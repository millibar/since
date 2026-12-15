import { addLocalDays, HOUR, MINUTE } from './time';
import type { Result } from './types';

/** 時計のずれを許容する幅（spec 3 章: 現在 + 1 分より後は記録できない） */
export const FUTURE_TOLERANCE = MINUTE;

export type QuickPick = 'now' | 'hour-ago' | 'yesterday' | 'day-before-yesterday' | 'week-ago';

/** F-REC-04 / F-EDIT-03: クイック選択の日時。日単位は同じ時刻で暦の日を戻す */
export function quickPick(kind: QuickPick, now: number): number {
  switch (kind) {
    case 'now':
      return now;
    case 'hour-ago':
      return now - HOUR;
    case 'yesterday':
      return addLocalDays(now, -1);
    case 'day-before-yesterday':
      return addLocalDays(now, -2);
    case 'week-ago':
      return addLocalDays(now, -7);
  }
}

/** F-REC-05: 記録日時の検証 */
export function validateRecordTime(t: number, now: number): Result<number> {
  if (!Number.isFinite(t) || t < 0) return { ok: false, error: '日時が正しくありません' };
  if (t > now + FUTURE_TOLERANCE) return { ok: false, error: '未来の日時は記録できません' };
  return { ok: true, value: t };
}
