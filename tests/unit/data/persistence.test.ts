import { describe, expect, it, vi } from 'vitest';
import { createMemoryRepository } from '../../../src/data/memoryRepository';
import { withPersistenceRequest } from '../../../src/data/persistence';
import { item } from './repositoryContract';

function fakeStorage(persisted = false) {
  return {
    persisted: vi.fn(async () => persisted),
    persist: vi.fn(async () => true),
  };
}

describe('F-DATA-04 永続ストレージの要求', () => {
  it('最初の保存時に persist() を 1 回だけ呼ぶ', async () => {
    const storage = fakeStorage();
    const repo = withPersistenceRequest(createMemoryRepository(), storage);
    await repo.listItems();
    await repo.getSettings();
    expect(storage.persist).not.toHaveBeenCalled();

    await repo.putItem(item('a'));
    await repo.saveSettings({ sort: 'name' });
    await repo.putItems([item('b')]);
    await repo.deleteItem('a');
    await repo.replaceAll([], { sort: 'manual' });
    await vi.waitFor(() => expect(storage.persist).toHaveBeenCalledTimes(1));
  });

  it('すでに永続化されていれば persist() を呼ばない', async () => {
    const storage = fakeStorage(true);
    const repo = withPersistenceRequest(createMemoryRepository(), storage);
    await repo.putItem(item('a'));
    await vi.waitFor(() => expect(storage.persisted).toHaveBeenCalled());
    expect(storage.persist).not.toHaveBeenCalled();
  });

  it('StorageManager がない環境でもエラーにならず、保存はできる', async () => {
    const repo = withPersistenceRequest(createMemoryRepository(), undefined);
    await repo.putItem(item('a'));
    expect(await repo.getItem('a')).toEqual(item('a'));
  });

  it('persist() が失敗しても保存は成功する', async () => {
    const storage = {
      persisted: vi.fn(async () => false),
      persist: vi.fn(async () => {
        throw new Error('denied');
      }),
    };
    const repo = withPersistenceRequest(createMemoryRepository(), storage);
    await repo.putItem(item('a'));
    await vi.waitFor(() => expect(storage.persist).toHaveBeenCalled());
    expect(await repo.getItem('a')).toEqual(item('a'));
  });
});
