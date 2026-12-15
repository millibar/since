import { openIdbRepository } from './idbRepository';
import { withPersistenceRequest } from './persistence';
import type { Repository } from './repository';

export type { Repository } from './repository';

/** アプリ本体で使うリポジトリ（IndexedDB + 永続ストレージ要求） */
export async function createAppRepository(): Promise<Repository> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  return withPersistenceRequest(await openIdbRepository(), storage);
}
