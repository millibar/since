import { type Repository, WRITE_METHODS } from './repository';

/** navigator.storage のうち使う部分 */
export interface StorageLike {
  persisted(): Promise<boolean>;
  persist(): Promise<boolean>;
}

/**
 * F-DATA-04: 最初の書き込みのあとに、永続ストレージを 1 回だけ要求する。
 * 要求は保存処理を待たせない。失敗しても保存には影響しない。
 */
export function withPersistenceRequest(
  repo: Repository,
  storage: StorageLike | undefined,
): Repository {
  let requested = false;

  async function request(): Promise<void> {
    try {
      if (storage && !(await storage.persisted())) await storage.persist();
    } catch {
      // 要求できなくてもアプリは動く
    }
  }

  const wrapped: Repository = { ...repo };
  for (const name of WRITE_METHODS) {
    const original = repo[name] as (...args: unknown[]) => Promise<void>;
    (wrapped[name] as (...args: unknown[]) => Promise<void>) = async (...args) => {
      await original(...args);
      if (!requested) {
        requested = true;
        void request();
      }
    };
  }
  return wrapped;
}
