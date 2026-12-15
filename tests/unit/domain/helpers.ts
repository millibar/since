/** テスト用: 端末ローカル時刻（既定 Asia/Tokyo）で epoch ms を作る。月は 1 始まり */
export function at(y: number, mo: number, d: number, h = 0, mi = 0, s = 0, ms = 0): number {
  return new Date(y, mo - 1, d, h, mi, s, ms).getTime();
}

export const SEC = 1000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

/** 基準時刻 2026-12-15 10:00（火曜日）— docs/test-plan.md 2 章 */
export const NOW = at(2026, 12, 15, 10);
