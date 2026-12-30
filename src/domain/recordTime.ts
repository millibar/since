import { addLocalDays, MINUTE } from './time';
import type { Result } from './types';

/** 時計のずれを許容する幅（spec 3 章: 現在 + 1 分より後は記録できない） */
export const FUTURE_TOLERANCE = MINUTE;

/** F-EDIT-03: 「昨日」の日時。現在と同じ時刻で暦の日を 1 日戻す（夏時間でも時刻を保つ） */
export function yesterdayAt(now: number): number {
  return addLocalDays(now, -1);
}

/** F-REC-05: 記録日時の検証 */
export function validateRecordTime(t: number, now: number): Result<number> {
  if (!Number.isFinite(t) || t < 0) return { ok: false, error: '日時が正しくありません' };
  if (t > now + FUTURE_TOLERANCE) return { ok: false, error: '未来の日時は記録できません' };
  return { ok: true, value: t };
}
