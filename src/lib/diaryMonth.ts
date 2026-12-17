import { formatClubMonth } from './clubDate';

// The diary moves month by month with 'YYYY-MM' keys, the format GET /api/diary/summary takes.

const pad = (n: number) => String(n).padStart(2, '0');

/** The local month of a date, as 'YYYY-MM'. */
export function currentMonthKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
}

/** The month `delta` months after (or before, if negative) a 'YYYY-MM' key. */
export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  return currentMonthKey(new Date(y, m - 1 + delta, 1));
}

/** «Noviembre 2026». */
export function formatDiaryMonth(key: string): string {
  const name = formatClubMonth(key);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** «5 nov» from a 'YYYY-MM-DD' day. */
export function formatShortDay(day: string): string {
  const [, , d] = day.split('-');
  const month = formatClubMonth(day).split(' ')[0];
  return `${Number(d)} ${month.slice(0, 3)}`;
}
