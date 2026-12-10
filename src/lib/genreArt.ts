import { Colors } from '@/theme';

/** The genres with their own illustration in the design, and their tile background. */
export const GENRE_ART: Record<string, { icon: number; bg: string }> = {
  'novela-historica': { bg: '#FBEFD2', icon: require('../../assets/images/tastes/history.png') },
  fantasia: { bg: '#F5F0FF', icon: require('../../assets/images/tastes/fantasy.png') },
  misterio: { bg: '#F4F4F8', icon: require('../../assets/images/tastes/mystery.png') },
  romantica: { bg: '#FFF0F5', icon: require('../../assets/images/tastes/romance.png') },
  'ciencia-ficcion': { bg: '#F0F5FF', icon: require('../../assets/images/tastes/scifi.png') },
  viajes: { bg: '#F0FFF5', icon: require('../../assets/images/tastes/travel.png') },
  naturaleza: { bg: '#F0FFF0', icon: require('../../assets/images/tastes/nature.png') },
  clasicos: { bg: '#F3E6D6', icon: require('../../assets/images/tastes/classics.png') },
};

/** Illustration (null → generic book icon) and background for a genre tile. */
export function genreArt(slug: string): { icon: number | null; bg: string } {
  return GENRE_ART[slug] ?? { icon: null, bg: Colors.chip };
}
