// Spanish number formats, written by hand: Hermes does not ship every Intl locale.

/** A rating with one decimal and a comma: 4.8 → "4,8". */
export function formatRating(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1).replace('.', ',');
}

/** A whole number with dots between thousands: 1264 → "1.264". */
export function formatCount(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** A short count: 1200 → "1,2 K", 2500000 → "2,5 M", 999 → "999". */
export function compactCount(value: number): string {
  const short = (n: number, unit: string) => `${String(Math.round(n * 10) / 10).replace('.', ',')} ${unit}`;
  if (value >= 1_000_000) return short(value / 1_000_000, 'M');
  if (value >= 1000) return short(value / 1000, 'K');
  return String(value);
}
