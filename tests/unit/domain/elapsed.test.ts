import { describe, expect, it } from 'vitest';
import { calendarDiff, elapsedLong, elapsedShort, formatSpan } from '../../../src/domain/elapsed';
import { at, DAY, HOUR, MIN, NOW, SEC } from './helpers';

const short = (diffMs: number) => elapsedShort(NOW - diffMs, NOW);
const label = (from: number, to: number) => elapsedShort(from, to);

describe('elapsedShort（一覧の経過表示）', () => {
  describe('F-ELAPSED-01 1 分未満は「たった今」', () => {
    it.each([0, 1, 59 * SEC, 59 * SEC + 999])('%i ms → たった今', (d) => {
      expect(short(d)).toEqual({ value: 'たった今', unit: '', sub: null });
    });
  });

  describe('F-ELAPSED-02 1 時間未満は「N 分」', () => {
    it('60 秒 → 1 分', () =>
      expect(short(60 * SEC)).toEqual({ value: '1', unit: '分', sub: null }));
    it('59 分 59 秒 → 59 分（切り捨て）', () => {
      expect(short(59 * MIN + 59 * SEC)).toEqual({ value: '59', unit: '分', sub: null });
    });
  });

  describe('F-ELAPSED-03 1 日未満は「N 時間」', () => {
    it('60 分 → 1 時間', () =>
      expect(short(HOUR)).toEqual({ value: '1', unit: '時間', sub: null }));
    it('23 時間 59 分 → 23 時間', () => {
      expect(short(23 * HOUR + 59 * MIN)).toEqual({ value: '23', unit: '時間', sub: null });
    });
  });

  describe('F-ELAPSED-04 100 日未満は「N 日」', () => {
    it('24 時間 → 1 日', () => expect(short(DAY)).toEqual({ value: '1', unit: '日', sub: null }));
    it('99 日 23 時間 → 99 日', () => {
      expect(short(99 * DAY + 23 * HOUR)).toEqual({ value: '99', unit: '日', sub: null });
    });
    it('日をまたいでも 24 時間未満なら時間で表示する（前日 23:00 → 当日 10:00）', () => {
      expect(label(at(2026, 12, 14, 23), NOW)).toEqual({ value: '11', unit: '時間', sub: null });
    });
  });

  describe('F-ELAPSED-05 1 年未満は「N ヶ月」＋補足「M 日」', () => {
    it('1/1 0:00 → 4/11 0:00（100 日）→ 3 ヶ月（10 日）', () => {
      expect(label(at(2026, 1, 1), at(2026, 4, 11))).toEqual({
        value: '3',
        unit: 'ヶ月',
        sub: '10日',
      });
    });
    it('99 日目まではまだ日で表示する（1/1 → 4/10）', () => {
      expect(label(at(2026, 1, 1), at(2026, 4, 10))).toEqual({
        value: '99',
        unit: '日',
        sub: null,
      });
    });
    it('364 日 → 11 ヶ月（M 日）', () => {
      expect(label(at(2026, 1, 1), at(2026, 12, 31))).toEqual({
        value: '11',
        unit: 'ヶ月',
        sub: '30日',
      });
    });
  });

  describe('F-ELAPSED-06 1 年以上は「N 年」＋補足「M ヶ月」', () => {
    it('1 年 2 ヶ月 3 日 → 1 年（2 ヶ月）', () => {
      expect(label(at(2025, 10, 12, 10), NOW)).toEqual({ value: '1', unit: '年', sub: '2ヶ月' });
    });
    it('12 年 → 12 年', () => {
      expect(label(at(2014, 12, 15, 10), NOW)).toEqual({ value: '12', unit: '年', sub: null });
    });
  });

  describe('F-ELAPSED-09 補足が 0 のときは出さない・未来は「たった今」', () => {
    it('ちょうど 4 ヶ月（122 日）→ 「4ヶ月」のみ', () => {
      expect(label(at(2026, 8, 15, 10), NOW)).toEqual({ value: '4', unit: 'ヶ月', sub: null });
    });
    it('ちょうど 3 ヶ月は 91 日なので、まだ「91日」', () => {
      expect(label(at(2026, 9, 15, 10), NOW)).toEqual({ value: '91', unit: '日', sub: null });
    });
    it('ちょうど 1 年 → 「1年」のみ', () => {
      expect(label(at(2025, 12, 15, 10), NOW)).toEqual({ value: '1', unit: '年', sub: null });
    });
    it('記録日時が現在より未来（時計のずれ）→ たった今', () => {
      expect(short(-5 * MIN)).toEqual({ value: 'たった今', unit: '', sub: null });
    });
  });
});

describe('F-ELAPSED-08 calendarDiff（暦の月計算・月末ルール）', () => {
  it.each([
    ['1/31 → 2/28', at(2026, 1, 31), at(2026, 2, 28), { months: 0, days: 28 }],
    ['1/31 → 3/1', at(2026, 1, 31), at(2026, 3, 1), { months: 1, days: 0 }],
    ['1/31 → 3/15', at(2026, 1, 31), at(2026, 3, 15), { months: 1, days: 14 }],
    ['1/31 → 3/31', at(2026, 1, 31), at(2026, 3, 31), { months: 2, days: 0 }],
    ['1/31 → 4/30', at(2026, 1, 31), at(2026, 4, 30), { months: 2, days: 30 }],
    ['1/31 → 5/1', at(2026, 1, 31), at(2026, 5, 1), { months: 3, days: 0 }],
    ['1/15 → 2/14', at(2026, 1, 15), at(2026, 2, 14), { months: 0, days: 30 }],
    ['1/15 → 2/15', at(2026, 1, 15), at(2026, 2, 15), { months: 1, days: 0 }],
    [
      '1/15 10:00 → 2/15 9:59',
      at(2026, 1, 15, 10),
      at(2026, 2, 15, 9, 59),
      { months: 0, days: 30 },
    ],
    ['うるう年 2024/2/29 → 2025/2/28', at(2024, 2, 29), at(2025, 2, 28), { months: 11, days: 30 }],
    ['うるう年 2024/2/29 → 2025/3/1', at(2024, 2, 29), at(2025, 3, 1), { months: 12, days: 0 }],
    ['年またぎ 2025/11/30 → 2026/2/1', at(2025, 11, 30), at(2026, 2, 1), { months: 2, days: 2 }],
    ['同時刻', NOW, NOW, { months: 0, days: 0 }],
  ])('%s', (_, from, to, expected) => {
    expect(calendarDiff(from, to)).toEqual(expected);
  });

  it('うるう年: 2024/2/29 → 2025/2/28 の表示は 11 ヶ月（30 日）、2025/3/1 で 1 年', () => {
    expect(label(at(2024, 2, 29), at(2025, 2, 28))).toEqual({
      value: '11',
      unit: 'ヶ月',
      sub: '30日',
    });
    expect(label(at(2024, 2, 29), at(2025, 3, 1))).toEqual({ value: '1', unit: '年', sub: null });
  });

  it('to が from より前なら 0 を返す', () => {
    expect(calendarDiff(NOW, NOW - DAY)).toEqual({ months: 0, days: 0 });
  });
});

describe('F-ELAPSED-07 elapsedLong（詳細画面の長い表記）', () => {
  const long = (diffMs: number) => elapsedLong(NOW - diffMs, NOW);

  it('1 分未満 → たった今', () => expect(long(30 * SEC)).toBe('たった今'));
  it('12 分 → 12分', () => expect(long(12 * MIN + 30 * SEC)).toBe('12分'));
  it('5 時間 12 分 → 5時間12分', () => expect(long(5 * HOUR + 12 * MIN)).toBe('5時間12分'));
  it('5 時間ちょうど → 5時間', () => expect(long(5 * HOUR + 30 * SEC)).toBe('5時間'));
  it('12 日 5 時間 → 12日と5時間', () =>
    expect(long(12 * DAY + 5 * HOUR + 59 * MIN)).toBe('12日と5時間'));
  it('12 日ちょうど → 12日', () => expect(long(12 * DAY + 59 * MIN)).toBe('12日'));
  it('102 日（1/1 → 4/13）→ 3ヶ月と12日（102日）', () => {
    expect(elapsedLong(at(2026, 1, 1), at(2026, 4, 13))).toBe('3ヶ月と12日（102日）');
  });
  it('4 ヶ月ちょうど → 4ヶ月（122日）', () => {
    expect(elapsedLong(at(2026, 8, 15, 10), NOW)).toBe('4ヶ月（122日）');
  });
  it('1 年 2 ヶ月 3 日 → 1年と2ヶ月（429日）', () => {
    expect(elapsedLong(at(2025, 10, 12, 10), NOW)).toBe('1年と2ヶ月（429日）');
  });
  it('ちょうど 1 年 → 1年（365日）', () => {
    expect(elapsedLong(at(2025, 12, 15, 10), NOW)).toBe('1年（365日）');
  });
  it('未来の日時 → たった今', () => expect(long(-HOUR)).toBe('たった今'));
});

describe('formatSpan（統計の間隔など、短い表記の 1 行文字列）', () => {
  it.each([
    [0, '1分未満'],
    [59 * SEC, '1分未満'],
    [MIN, '1分'],
    [5 * MIN, '5分'],
    [3 * HOUR, '3時間'],
    [35 * DAY, '35日'],
  ])('%i ms → %s', (d, expected) => {
    expect(formatSpan(NOW - d, NOW)).toBe(expected);
  });
  it('100 日以上は補足なしの「Nヶ月」「N年」', () => {
    expect(formatSpan(at(2026, 1, 1), at(2026, 4, 11))).toBe('3ヶ月');
    expect(formatSpan(at(2025, 10, 12, 10), NOW)).toBe('1年');
  });
});
