import { fireEvent, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBackup, serializeBackup } from '../../src/domain/backup';
import { cardNames, DAY, makeItem, NOW, renderApp } from './helpers';

const items = () => [
  makeItem('a', { name: '床屋', order: 0, history: [NOW - 3 * DAY] }),
  makeItem('b', { name: '歯医者', order: 1, history: [NOW - 30 * DAY] }),
  makeItem('c', { name: 'エアコン掃除', order: 2 }),
];

async function openSettings() {
  await fireEvent.click(screen.getByRole('button', { name: '設定' }));
  await vi.advanceTimersByTimeAsync(0);
  return screen.getByRole('dialog', { name: '設定' });
}

async function pickFile(dialog: HTMLElement, text: string, name = 'backup.json') {
  const file = new File([text], name, { type: 'application/json' });
  await fireEvent.change(within(dialog).getByLabelText('復元するファイル'), {
    target: { files: [file] },
  });
  await vi.advanceTimersByTimeAsync(0);
  await vi.advanceTimersByTimeAsync(0);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('F-DATA-05 設定シート', () => {
  it('ヘッダー右上のボタンで開き、並び順・バックアップ・復元・アプリ情報がある', async () => {
    await renderApp(items());
    const dialog = await openSettings();
    expect(within(dialog).getByRole('radiogroup', { name: '並び順' })).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'バックアップを書き出す' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'バックアップから復元' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/バージョン/)).toBeInTheDocument();
  });
});

describe('F-LIST-02 並び順の選択', () => {
  it('選ぶとすぐ一覧が並び替わり、設定が保存される', async () => {
    const { repo } = await renderApp(items());
    const dialog = await openSettings();
    expect(within(dialog).getByRole('radio', { name: '手動' })).toBeChecked();
    await fireEvent.click(within(dialog).getByRole('radio', { name: '経過が長い順' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(cardNames()).toEqual(['歯医者', '床屋', 'エアコン掃除']);
    await fireEvent.click(within(dialog).getByRole('radio', { name: '名前順' }));
    await vi.advanceTimersByTimeAsync(0);
    // 漢字どうしの順は照合表しだいなので、カタカナが先に来ることだけ確認する
    expect(cardNames()[0]).toBe('エアコン掃除');
    expect(await repo.getSettings()).toEqual({ sort: 'name' });
  });

  it('保存済みの並び順が選ばれた状態で開く', async () => {
    await renderApp(items(), { sort: 'elapsed-asc' });
    const dialog = await openSettings();
    expect(within(dialog).getByRole('radio', { name: '経過が短い順' })).toBeChecked();
  });
});

describe('F-DATA-02 バックアップの書き出し', () => {
  it('共有に対応していれば共有シートで、JSON ファイルを渡す', async () => {
    const share = vi.fn(async (_data: ShareData) => {});
    vi.stubGlobal('navigator', { ...navigator, share, canShare: () => true });
    await renderApp(items());
    const dialog = await openSettings();
    await fireEvent.click(within(dialog).getByRole('button', { name: 'バックアップを書き出す' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(share).toHaveBeenCalledTimes(1);
    const file = share.mock.calls[0]?.[0].files?.[0];
    expect(file?.name).toBe('since-backup-2026-12-15.json');
    const json = JSON.parse((await file?.text()) ?? '');
    expect(json).toMatchObject({ app: 'since', version: 1, exportedAt: NOW });
    expect(json.items).toHaveLength(3);
  });

  it('共有をキャンセルしてもエラーを出さない', async () => {
    const share = vi.fn(async () => {
      throw new DOMException('canceled', 'AbortError');
    });
    vi.stubGlobal('navigator', { ...navigator, share, canShare: () => true });
    await renderApp(items());
    const dialog = await openSettings();
    await fireEvent.click(within(dialog).getByRole('button', { name: 'バックアップを書き出す' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('共有に対応していなければダウンロードする', async () => {
    vi.stubGlobal('navigator', { ...navigator, share: undefined, canShare: undefined });
    const createObjectURL = vi.fn(() => 'blob:backup');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('since-backup-2026-12-15.json');
      expect(this.href).toBe('blob:backup');
    });
    await renderApp(items());
    const dialog = await openSettings();
    await fireEvent.click(within(dialog).getByRole('button', { name: 'バックアップを書き出す' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(click).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('バックアップを書き出しました');
  });
});

describe('F-DATA-03 復元', () => {
  const backupText = () =>
    serializeBackup(
      createBackup(
        [
          makeItem('x', { name: '電池交換', history: [NOW - 5 * DAY] }),
          makeItem('y', { name: '禁煙', order: 1 }),
        ],
        { sort: 'name' },
        NOW - DAY,
      ),
    );

  it('ファイルを選ぶと確認が出て、キャンセルすると何も変わらない', async () => {
    const { repo } = await renderApp(items());
    const dialog = await openSettings();
    await pickFile(dialog, backupText());
    const confirm = within(dialog).getByRole('alertdialog', {
      name: 'バックアップから復元しますか？',
    });
    expect(confirm).toHaveTextContent('2件');
    expect(confirm).toHaveTextContent('今の3件の項目は消えます');
    await fireEvent.click(within(confirm).getByRole('button', { name: 'キャンセル' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(within(dialog).queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(await repo.listItems()).toHaveLength(3);
    expect(cardNames()).toEqual(['床屋', '歯医者', 'エアコン掃除']);
  });

  it('「復元する」で全件と設定が置き換わり、シートが閉じてトーストが出る', async () => {
    const { repo } = await renderApp(items());
    const dialog = await openSettings();
    await pickFile(dialog, backupText());
    await fireEvent.click(within(dialog).getByRole('button', { name: '復元する' }));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(cardNames()).toEqual(['禁煙', '電池交換']);
    expect((await repo.listItems()).map((i) => i.id).sort()).toEqual(['x', 'y']);
    expect(await repo.getSettings()).toEqual({ sort: 'name' });
    expect(screen.getByRole('status')).toHaveTextContent('2件の項目を復元しました');
  });

  it.each([
    ['JSON でない', 'not json', 'JSON ファイルとして読み込めません'],
    [
      '別のアプリのファイル',
      '{"app":"other","version":1}',
      'Since のバックアップファイルではありません',
    ],
  ])('不正なファイル（%s）はエラーを表示し、既存のデータは残る', async (_, text, message) => {
    const { repo } = await renderApp(items());
    const dialog = await openSettings();
    await pickFile(dialog, text);
    expect(within(dialog).getByRole('alert')).toHaveTextContent(message);
    expect(within(dialog).queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(await repo.listItems()).toHaveLength(3);
  });

  it('保存に失敗したらエラーを表示し、表示中のデータも元のまま', async () => {
    const { repo } = await renderApp(items());
    vi.spyOn(repo, 'replaceAll').mockRejectedValue(new Error('quota'));
    const dialog = await openSettings();
    await pickFile(dialog, backupText());
    await fireEvent.click(within(dialog).getByRole('button', { name: '復元する' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(within(dialog).getByRole('alert')).toHaveTextContent('復元できませんでした');
    expect(cardNames()).toEqual(['床屋', '歯医者', 'エアコン掃除']);
  });
});
