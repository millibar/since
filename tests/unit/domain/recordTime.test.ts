import { describe, expect, it } from 'vitest';
import { validateRecordTime, yesterdayAt } from '../../../src/domain/recordTime';
import { at, NOW, SEC } from './helpers';

describe('F-EDIT-03 「昨日」の日時', () => {
  it('同じ時刻で暦の日を 1 日戻す', () => {
    expect(yesterdayAt(NOW)).toBe(at(2026, 12, 14, 10));
  });
  it('年初・月初をまたぐ', () => {
    expect(yesterdayAt(at(2027, 1, 1, 8, 30))).toBe(at(2026, 12, 31, 8, 30));
    expect(yesterdayAt(at(2026, 3, 1, 7))).toBe(at(2026, 2, 28, 7));
  });
});

describe('F-REC-05 未来日時の拒否', () => {
  it('現在 + 60 秒までは受け付ける', () => {
    expect(validateRecordTime(NOW, NOW)).toEqual({ ok: true, value: NOW });
    expect(validateRecordTime(NOW + 60 * SEC, NOW)).toEqual({ ok: true, value: NOW + 60 * SEC });
    expect(validateRecordTime(at(2000, 1, 1), NOW).ok).toBe(true);
  });
  it('現在 + 60 秒 + 1ms は拒否する', () => {
    expect(validateRecordTime(NOW + 60 * SEC + 1, NOW)).toEqual({
      ok: false,
      error: '未来の日時は記録できません',
    });
  });
  it('不正な値（NaN・負の値）は拒否する', () => {
    expect(validateRecordTime(Number.NaN, NOW)).toEqual({
      ok: false,
      error: '日時が正しくありません',
    });
    expect(validateRecordTime(-1, NOW).ok).toBe(false);
  });
});
