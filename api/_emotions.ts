export const VALID_EMOTIONS = [
  'feliz', 'triste', 'emocionada', 'motivada', 'nostálgica',
  'aburrida', 'sorprendida', 'reflexiva', 'frustrada',
  'inspirada', 'asustada', 'ansiosa',
] as const;

export type Emotion = typeof VALID_EMOTIONS[number];

export function validateEmotions(emotions: unknown[]): string[] {
  const valid = VALID_EMOTIONS as readonly string[];
  return emotions.filter((e) => typeof e !== 'string' || !valid.includes(e)) as string[];
}
