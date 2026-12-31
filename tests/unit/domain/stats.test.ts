import { describe, expect, it } from 'vitest';
import { formatSpan } from '../../../src/domain/elapsed';
import { computeStats, intervals } from '../../../src/domain/stats';
import { at, DAY, NOW } from './helpers';

describe('F-DETAIL-02 統計', () => {
  it('記録 1 件以下なら null（統計を出さない）', () => {
    expect(computeStats([], NOW)).toBeNull();
    expect(computeStats([at(2026, 12, 1)], NOW)).toBeNull();
  });

  it('[12/10, 11/10, 10/1]、now=12/15 → 回数 3、平均 35日、最長 40日、前回 30日', () => {
    const history = [at(2026, 12, 10, 10), at(2026, 11, 10, 10), at(2026, 10, 1, 10)];
    const s = computeStats(history, NOW);
    expect(s).not.toBeNull();
    if (!s) return;
    expect(s.count).toBe(3);
    expect(formatSpan(s.average.from, s.average.to)).toBe('35日');
    expect(formatSpan(s.longest.from, s.longest.to)).toBe('40日');
    expect(s.longestIsCurrent).toBe(false);
    expect(formatSpan(s.previous.from, s.previous.to)).toBe('30日');
  });

  it('現在の経過がいちばん長ければ、それを最長とする', () => {
    const s = computeStats([at(2026, 10, 1, 10), at(2026, 9, 25, 10)], NOW);
    expect(s?.longestIsCurrent).toBe(true);
    expect(s && formatSpan(s.longest.from, s.longest.to)).toBe('75日');
  });

  it('平均 12.5 日 → 「12日」（切り捨て）', () => {
    const s = computeStats([at(2026, 12, 13, 22), at(2026, 12, 1, 10)], NOW);
    expect(s && formatSpan(s.average.from, s.average.to)).toBe('12日');
  });

  it('100 日以上の間隔は「3ヶ月」のような短い表記', () => {
    const s = computeStats([at(2026, 4, 11), at(2026, 1, 1)], at(2026, 4, 12));
    expect(s && formatSpan(s.previous.from, s.previous.to)).toBe('3ヶ月');
  });

  it('1 分未満の間隔は「たった今」でなく「1分未満」', () => {
    const now = at(2026, 12, 15, 10);
    const s = computeStats([now - 30_000, now - 60_000], now);
    expect(s).not.toBeNull();
    if (!s) return;
    expect(formatSpan(s.average.from, s.average.to)).toBe('1分未満');
    expect(formatSpan(s.longest.from, s.longest.to)).toBe('1分未満');
    expect(formatSpan(s.previous.from, s.previous.to)).toBe('1分未満');
  });
});

describe('F-DETAIL-03 履歴の各行の前回からの間隔', () => {
  it('新しい順の履歴に対し、各行の 1 つ古い記録との差を返す。最古の行は null', () => {
    const h = [10 * DAY, 7 * DAY, 2 * DAY];
    expect(intervals(h)).toEqual([3 * DAY, 5 * DAY, null]);
  });
  it('空・1 件', () => {
    expect(intervals([])).toEqual([]);
    expect(intervals([DAY])).toEqual([null]);
  });
});
