import { addLocalDays, DAY, HOUR, MINUTE } from './time';

/** 一覧に出す経過表示（大きな数字 + 単位 + 補足） */
export interface ElapsedLabel {
  value: string;
  unit: string;
  sub: string | null;
}

const JUST_NOW = 'たった今';

/**
 * from から m ヶ月後の日時（端末ローカル時刻）。
 * F-ELAPSED-08: 同じ日が存在しない月は、翌月 1 日（同じ時刻）とする。
 */
function addMonthsAnchor(from: number, m: number): number {
  const f = new Date(from);
  const day = f.getDate();
  const d = new Date(from);
  d.setDate(1);
  d.setMonth(f.getMonth() + m);
  const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  if (day <= daysInMonth) {
    d.setDate(day);
  } else {
    d.setMonth(d.getMonth() + 1, 1);
  }
  return d.getTime();
}

/** from から to までの、暦の上で経過した日数（時刻も考慮して切り捨て） */
function wholeDays(from: number, to: number): number {
  if (to <= from) return 0;
  let n = Math.floor((to - from) / DAY);
  while (n > 0 && addLocalDays(from, n) > to) n--;
  while (addLocalDays(from, n + 1) <= to) n++;
  return n;
}

/** F-ELAPSED-08: 暦の月数と、その残りの日数 */
export function calendarDiff(from: number, to: number): { months: number; days: number } {
  if (to <= from) return { months: 0, days: 0 };
  const f = new Date(from);
  const t = new Date(to);
  let months = (t.getFullYear() - f.getFullYear()) * 12 + (t.getMonth() - f.getMonth());
  while (months > 0 && addMonthsAnchor(from, months) > to) months--;
  return { months, days: wholeDays(addMonthsAnchor(from, months), to) };
}

/** F-ELAPSED-01〜06, 09: 一覧の経過表示 */
export function elapsedShort(from: number, now: number): ElapsedLabel {
  const diff = now - from;
  const make = (value: number, unit: string, sub: string | null = null) => ({
    value: String(value),
    unit,
    sub,
  });

  if (diff < MINUTE) return { value: JUST_NOW, unit: '', sub: null };
  if (diff < HOUR) return make(Math.floor(diff / MINUTE), '分');
  const days = wholeDays(from, now);
  if (days < 1) return make(Math.floor(diff / HOUR), '時間');
  if (days < 100) return make(days, '日');

  const { months, days: restDays } = calendarDiff(from, now);
  if (months < 12) return make(months, 'ヶ月', restDays > 0 ? `${restDays}日` : null);
  const restMonths = months % 12;
  return make(Math.floor(months / 12), '年', restMonths > 0 ? `${restMonths}ヶ月` : null);
}

/** F-ELAPSED-07: 詳細画面の長い表記 */
export function elapsedLong(from: number, now: number): string {
  const diff = now - from;
  if (diff < MINUTE) return JUST_NOW;
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}分`;

  const days = wholeDays(from, now);
  if (days < 1) {
    const minutes = Math.floor((diff % HOUR) / MINUTE);
    return `${Math.floor(diff / HOUR)}時間${minutes > 0 ? `${minutes}分` : ''}`;
  }
  if (days < 100) {
    const hours = Math.floor((now - addLocalDays(from, days)) / HOUR);
    return `${days}日${hours > 0 ? `と${hours}時間` : ''}`;
  }

  const { months, days: restDays } = calendarDiff(from, now);
  const total = `（${days}日）`;
  if (months < 12) return `${months}ヶ月${restDays > 0 ? `と${restDays}日` : ''}${total}`;
  const restMonths = months % 12;
  return `${Math.floor(months / 12)}年${restMonths > 0 ? `と${restMonths}ヶ月` : ''}${total}`;
}

/**
 * F-DETAIL-02/03: 短い表記を 1 つの文字列にする（統計・履歴の間隔。補足は付けない）。
 * 間隔は「いま」ではないので、1 分未満は「たった今」でなく「1分未満」とする。
 */
export function formatSpan(from: number, to: number): string {
  if (to - from < MINUTE) return '1分未満';
  const { value, unit } = elapsedShort(from, to);
  return `${value}${unit}`;
}
