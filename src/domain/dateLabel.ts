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

/** F-DETAIL-01/03: 年・曜日・時刻付きの日時（2026/11/22(日) 9:05） */
export function formatDateTime(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}(${WEEKDAYS[d.getDay()]}) ${time(d)}`;
}

/** F-EDIT-03: 追加シートの日時（12/15(火) 10:00 / 年が異なれば 2025/3/4(火) 9:05） */
export function formatDateTimeShort(t: number, now: number): string {
  const d = new Date(t);
  const md = `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAYS[d.getDay()]}) ${time(d)}`;
  return d.getFullYear() === new Date(now).getFullYear() ? md : `${d.getFullYear()}/${md}`;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 日時入力欄（input type="datetime-local"）の値にする（ローカル時刻、分まで） */
export function toDateTimeLocal(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/** 日時入力欄の値を epoch ms にする。不正なら NaN */
export function parseDateTimeLocal(s: string): number {
  const m = LOCAL_PATTERN.exec(s);
  if (!m) return Number.NaN;
  const [y, mo, d, h, mi, sec] = m.slice(1).map((v) => Number(v ?? 0)) as number[];
  const date = new Date(y ?? 0, (mo ?? 0) - 1, d, h, mi, sec);
  const valid =
    date.getFullYear() === y &&
    date.getMonth() === (mo ?? 0) - 1 &&
    date.getDate() === d &&
    date.getHours() === h &&
    date.getMinutes() === mi;
  return valid ? date.getTime() : Number.NaN;
}
