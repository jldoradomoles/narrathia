// Calendar days travel as 'YYYY-MM-DD' (the DATE columns) and show as 'DD/MM/YYYY'.

const pad = (n: number) => String(n).padStart(2, '0');

/** The local calendar day of a Date, as 'YYYY-MM-DD'. */
export function toIsoDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The day of an API date ('2026-11-02' or '2026-11-02T00:00:00.000Z'), or null. */
export function isoDayOf(value: string | null | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null;
}

/** A 'YYYY-MM-DD' day as a local Date at midnight. */
export function dateOfIsoDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** A 'YYYY-MM-DD' day as 'DD/MM/YYYY'. */
export function formatDay(day: string): string {
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}
