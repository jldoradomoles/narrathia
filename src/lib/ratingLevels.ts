import { Colors } from '@/theme';

/**
 * The five answers to "¿Qué te ha parecido esta lectura?", one per review rating (1–5).
 * `art` is the illustration of «Mi valoración», which already carries the label and the stars.
 */
export const RATING_LEVELS = [
  {
    rating: 1,
    label: 'No me ha gustado',
    color: Colors.primary,
    art: require('../../assets/images/ratings/1-no-me-ha-gustado.webp'),
  },
  {
    rating: 2,
    label: 'No es para mí',
    color: Colors.rosePowder,
    art: require('../../assets/images/ratings/2-no-es-para-mi.webp'),
  },
  {
    rating: 3,
    label: 'Me ha gustado',
    color: Colors.sage,
    art: require('../../assets/images/ratings/3-me-ha-gustado.webp'),
  },
  {
    rating: 4,
    label: 'Me ha encantado',
    color: Colors.primaryLight,
    art: require('../../assets/images/ratings/4-me-ha-encantado.webp'),
  },
  {
    rating: 5,
    label: 'Inolvidable',
    color: Colors.gold,
    art: require('../../assets/images/ratings/5-inolvidable.webp'),
  },
] as const;
