const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/**
 * «noviembre 2026» from a DATE ('2026-11-01') or an ISO timestamp; '' when there is none.
 * Reads the year and month from the text itself, so the time zone cannot move it to the month before.
 */
export function formatClubMonth(date: string | null): string {
  const match = date?.match(/^(\d{4})-(\d{2})/);
  if (!match) return '';
  const month = MONTHS[Number(match[2]) - 1];
  return month ? `${month} ${match[1]}` : '';
}
