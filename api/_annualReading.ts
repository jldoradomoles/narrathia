/**
 * Dates of the annual reading challenge («Más libros leídos del año»): every reader takes part, the year is
 * Madrid's calendar year and it closes on 31 December at noon, Spanish time.
 */

/** No year before this one is ever closed (the challenge started in 2026). */
export const FIRST_ANNUAL_YEAR = 2026;

const madridYearFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric' });

/** The calendar year in Madrid at `now`. */
export function madridYear(now: Date): number {
  return Number(madridYearFormat.format(now));
}

/** 31 December of `year` at 12:00 in Madrid; Spain is always on UTC+1 in December. */
export function annualCloseAt(year: number): Date {
  return new Date(Date.UTC(year, 11, 31, 11, 0, 0));
}

/**
 * Years whose cut-off has gone by at `now`: the current one after its noon of 31 December and the previous
 * one (in case nobody came between its cut-off and New Year), never before FIRST_ANNUAL_YEAR. Ascending.
 */
export function yearsToClose(now: Date): number[] {
  const year = madridYear(now);
  return [year - 1, year].filter((y) => y >= FIRST_ANNUAL_YEAR && annualCloseAt(y).getTime() <= now.getTime());
}
