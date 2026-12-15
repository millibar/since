import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { openIdbRepository } from '../../../src/data/idbRepository';
import { item, repositoryContract } from './repositoryContract';

let seq = 0;
const uniqueName = () => `since-test-${++seq}`;

repositoryContract('IndexedDB', () => openIdbRepository(uniqueName()));

describe('F-DATA-01 IndexedDB の永続化', () => {
  it('DB を閉じて開き直してもデータが残る', async () => {
    const name = uniqueName();
    const first = await openIdbRepository(name);
    await first.putItems([item('a'), item('b', { order: 1 })]);
    await first.saveSettings({ sort: 'elapsed-desc' });
    first.close();

    const second = await openIdbRepository(name);
    expect((await second.listItems()).map((i) => i.id).sort()).toEqual(['a', 'b']);
    expect(await second.getSettings()).toEqual({ sort: 'elapsed-desc' });
    second.close();
  });

  it('保存されている設定が壊れていたら既定値を返す', async () => {
    const name = uniqueName();
    const repo = await openIdbRepository(name);
    await repo.saveSettings({ sort: 'bogus' } as never);
    expect(await repo.getSettings()).toEqual({ sort: 'manual' });
    repo.close();
  });
});
