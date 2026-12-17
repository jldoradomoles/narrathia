import { isUploadedImage } from './_uploads';

// Club emblem keys; the app has the same list in src/lib/clubEmblems.ts (a test checks both match).
export const CLUB_EMBLEM_KEYS = [
  'novela-historica', 'fantasia', 'misterio', 'romantica', 'ciencia-ficcion', 'viajes', 'naturaleza', 'clasicos',
] as const;

/** clubs.cover_url accepts null (no emblem), "preset:<known emblem key>" or a photo uploaded for clubs. */
export function isValidClubCover(value: unknown): value is string | null {
  if (value === null) return true;
  if (typeof value !== 'string') return false;
  if (value.startsWith('preset:')) return (CLUB_EMBLEM_KEYS as readonly string[]).includes(value.slice(7));
  return isUploadedImage(value, 'club');
}
