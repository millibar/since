import { DEFAULT_SETTINGS, type Settings, SORT_KEYS, type SortKey } from '../domain/types';

/** 保存されていた値を Settings として読む。不正なら既定値 */
export function normalizeSettings(raw: unknown): Settings {
  const sort = (raw as { sort?: unknown } | null | undefined)?.sort;
  return SORT_KEYS.includes(sort as SortKey) ? { sort: sort as SortKey } : { ...DEFAULT_SETTINGS };
}
