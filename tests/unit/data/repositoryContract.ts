import { beforeEach, describe, expect, it } from 'vitest';
import type { Repository } from '../../../src/data/repository';
import type { Item } from '../../../src/domain/types';

export const item = (id: string, overrides: Partial<Item> = {}): Item => ({
  id,
  name: `項目 ${id}`,
  icon: 'clock',
  color: 'gray',
  memo: '',
  history: [3000, 2000, 1000],
  order: 0,
  createdAt: 1000,
  ...overrides,
});

const byId = (items: Item[]) => [...items].sort((a, b) => a.id.localeCompare(b.id));

/**
 * F-DATA-01: Repository の契約テスト。インメモリ実装と IndexedDB 実装の両方に適用する。
 * create は毎回まっさらなリポジトリを返すこと。
 */
export function repositoryContract(name: string, create: () => Promise<Repository>) {
  describe(`F-DATA-01 Repository 契約（${name}）`, () => {
    let repo: Repository;
    beforeEach(async () => {
      repo = await create();
    });

    it('最初は項目 0 件・設定は既定値（manual）', async () => {
      expect(await repo.listItems()).toEqual([]);
      expect(await repo.getSettings()).toEqual({ sort: 'manual' });
    });

    it('putItem で追加し、listItems / getItem で読める', async () => {
      await repo.putItem(item('a'));
      await repo.putItem(item('b', { order: 1 }));
      expect(byId(await repo.listItems())).toEqual([item('a'), item('b', { order: 1 })]);
      expect(await repo.getItem('a')).toEqual(item('a'));
      expect(await repo.getItem('zzz')).toBeUndefined();
    });

    it('同じ id の putItem は上書き', async () => {
      await repo.putItem(item('a'));
      await repo.putItem(item('a', { name: '変更後', history: [] }));
      expect(await repo.listItems()).toEqual([item('a', { name: '変更後', history: [] })]);
    });

    it('putItems でまとめて保存できる（並び替えの確定など）', async () => {
      await repo.putItems([item('a', { order: 1 }), item('b', { order: 0 })]);
      await repo.putItems([item('a', { order: 0 }), item('b', { order: 1 })]);
      expect(byId(await repo.listItems()).map((i) => i.order)).toEqual([0, 1]);
    });

    it('putItems が途中で失敗したら何も変更しない', async () => {
      await repo.putItem(item('a'));
      const broken = { ...item('x'), id: undefined } as unknown as Item;
      await expect(repo.putItems([item('a', { name: '変更' }), broken])).rejects.toThrow();
      expect(await repo.listItems()).toEqual([item('a')]);
    });

    it('deleteItem で削除できる。存在しない id でもエラーにならない', async () => {
      await repo.putItems([item('a'), item('b')]);
      await repo.deleteItem('a');
      await repo.deleteItem('zzz');
      expect((await repo.listItems()).map((i) => i.id)).toEqual(['b']);
    });

    it('設定を保存して読める', async () => {
      await repo.saveSettings({ sort: 'elapsed-desc' });
      expect(await repo.getSettings()).toEqual({ sort: 'elapsed-desc' });
    });

    it('読み出した値を書き換えても、保存データは変わらない', async () => {
      await repo.putItem(item('a'));
      const [loaded] = await repo.listItems();
      loaded?.history.push(1);
      const settings = await repo.getSettings();
      settings.sort = 'name';
      expect(await repo.getItem('a')).toEqual(item('a'));
      expect(await repo.getSettings()).toEqual({ sort: 'manual' });
    });

    it('保存後に元のオブジェクトを書き換えても、保存データは変わらない', async () => {
      const original = item('a');
      await repo.putItem(original);
      original.history.push(1);
      original.name = '書き換え';
      expect(await repo.getItem('a')).toEqual(item('a'));
    });

    describe('F-DATA-03 replaceAll（復元）', () => {
      it('全項目と設定をまとめて置き換える', async () => {
        await repo.putItems([item('a'), item('b')]);
        await repo.replaceAll([item('c'), item('d')], { sort: 'name' });
        expect(byId(await repo.listItems()).map((i) => i.id)).toEqual(['c', 'd']);
        expect(await repo.getSettings()).toEqual({ sort: 'name' });
      });

      it('途中で失敗したら何も変更しない（既存データを壊さない）', async () => {
        await repo.putItems([item('a'), item('b')]);
        await repo.saveSettings({ sort: 'elapsed-asc' });
        const broken = { ...item('x'), id: undefined } as unknown as Item;
        await expect(repo.replaceAll([item('c'), broken], { sort: 'name' })).rejects.toThrow();
        expect(byId(await repo.listItems()).map((i) => i.id)).toEqual(['a', 'b']);
        expect(await repo.getSettings()).toEqual({ sort: 'elapsed-asc' });
      });
    });
  });
}
