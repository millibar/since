import { describe, expect, it } from 'vitest';
import { quickPick, validateRecordTime } from '../../../src/domain/recordTime';
import { at, HOUR, NOW, SEC } from './helpers';

describe('F-REC-04 クイック選択の日時', () => {
  it('今', () => expect(quickPick('now', NOW)).toBe(NOW));
  it('1時間前 = 60 分前', () => expect(quickPick('hour-ago', NOW)).toBe(NOW - HOUR));
  it('昨日 / 一昨日 / 1週間前 = 同じ時刻で暦の日を戻す', () => {
    expect(quickPick('yesterday', NOW)).toBe(at(2026, 12, 14, 10));
    expect(quickPick('day-before-yesterday', NOW)).toBe(at(2026, 12, 13, 10));
    expect(quickPick('week-ago', NOW)).toBe(at(2026, 12, 8, 10));
  });
  it('年初・月初をまたぐ', () => {
    const now = at(2027, 1, 1, 8, 30);
    expect(quickPick('yesterday', now)).toBe(at(2026, 12, 31, 8, 30));
    expect(quickPick('week-ago', now)).toBe(at(2026, 12, 25, 8, 30));
    expect(quickPick('day-before-yesterday', at(2026, 3, 1, 7))).toBe(at(2026, 2, 27, 7));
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
