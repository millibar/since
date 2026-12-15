import { differenceInCalendarDays } from 'date-fns';

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'] as const;

function time(d: Date): string {
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** F-DATE-01: 最終実施日の表記（今日 14:30 / 昨日 14:30 / 11/22(日) / 2025/3/4(火)） */
export function formatLastDone(t: number, now: number): string {
  const d = new Date(t);
  const days = differenceInCalendarDays(now, t);
  if (days === 0) return `今日 ${time(d)}`;
  if (days === 1) return `昨日 ${time(d)}`;
  const md = `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAYS[d.getDay()]})`;
  return d.getFullYear() === new Date(now).getFullYear() ? md : `${d.getFullYear()}/${md}`;
}

/** F-LIST-04: ヘッダーの日付（12月15日 火曜日） */
export function formatHeaderDate(now: number): string {
  const d = new Date(now);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${WEEKDAYS[d.getDay()]}曜日`;
}
