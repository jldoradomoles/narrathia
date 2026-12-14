import { Colors } from '@/theme';

/** The five answers to "¿Qué te ha parecido esta historia?", one per review rating (1–5). */
export const RATING_LEVELS = [
  { rating: 1, label: 'No me gustó', color: Colors.primary },
  { rating: 2, label: 'Regular', color: Colors.rosePowder },
  { rating: 3, label: 'Me gustó', color: Colors.sage },
  { rating: 4, label: 'Me encantó', color: Colors.primaryLight },
  { rating: 5, label: 'Inolvidable', color: Colors.gold },
] as const;
