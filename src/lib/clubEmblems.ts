import { GENRE_ART } from '@/lib/genreArt';

/** Club emblems: the genre illustrations, in the same order as api/_clubEmblems.ts (a test checks both match). */
const EMBLEM_LABELS: [key: string, label: string][] = [
  ['novela-historica', 'Novela histórica'],
  ['fantasia', 'Fantasía'],
  ['misterio', 'Misterio'],
  ['romantica', 'Romántica'],
  ['ciencia-ficcion', 'Ciencia ficción'],
  ['viajes', 'Viajes'],
  ['naturaleza', 'Naturaleza'],
  ['clasicos', 'Clásicos'],
];

export type ClubEmblemInfo = { key: string; label: string; icon: number; bg: string };

export const CLUB_EMBLEMS: readonly ClubEmblemInfo[] = EMBLEM_LABELS.map(([key, label]) => ({ key, label, ...GENRE_ART[key] }));

/** clubs.cover_url value for an emblem. */
export const clubEmblemUrl = (key: string) => `preset:${key}`;

/** The emblem stored in a club's cover_url, or null when it holds none we know. */
export function clubEmblemOf(coverUrl: string | null): ClubEmblemInfo | null {
  if (!coverUrl?.startsWith('preset:')) return null;
  return CLUB_EMBLEMS.find((e) => e.key === coverUrl.slice(7)) ?? null;
}

/** Whether a club's cover_url is a photo uploaded for it (and not an emblem). */
export const isClubPhoto = (coverUrl: string | null): coverUrl is string => !!coverUrl?.startsWith('https://');
