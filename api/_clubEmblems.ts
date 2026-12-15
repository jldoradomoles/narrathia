// Club emblem keys; the app has the same list in src/lib/clubEmblems.ts (a test checks both match).
export const CLUB_EMBLEM_KEYS = [
  'novela-historica', 'fantasia', 'misterio', 'romantica', 'ciencia-ficcion', 'viajes', 'naturaleza', 'clasicos',
] as const;

/** clubs.cover_url accepts null (no emblem) or "preset:<known emblem key>". */
export function isValidClubCover(value: unknown): value is string | null {
  if (value === null) return true;
  return typeof value === 'string' && value.startsWith('preset:')
    && (CLUB_EMBLEM_KEYS as readonly string[]).includes(value.slice(7));
}
