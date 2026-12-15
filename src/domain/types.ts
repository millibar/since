export const SORT_KEYS = ['manual', 'elapsed-desc', 'elapsed-asc', 'name'] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface Item {
  id: string;
  /** 1〜40 文字（前後空白除去後） */
  name: string;
  /** 同梱アイコンの ID。未知の値もありうる（復元データなど）ので表示時に resolveIcon を通す */
  icon: string;
  /** パレットの色 ID。表示時に resolveColor を通す */
  color: string;
  /** 0〜200 文字 */
  memo: string;
  /** 記録日時 (epoch ms)。新しい順 */
  history: number[];
  /** 手動並び順（小さいほど上） */
  order: number;
  createdAt: number;
}

export interface Settings {
  sort: SortKey;
}

export const DEFAULT_SETTINGS: Settings = { sort: 'manual' };

/** 検証結果 */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
