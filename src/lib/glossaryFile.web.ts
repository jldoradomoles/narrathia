import type { GlossaryEntry } from './glossary';

// Expo web is only used in development, and expo-file-system does nothing there: the browser keeps the words.
const keyOf = (userId: string) => `glosario-${userId}`;

export async function readGlossary(userId: string): Promise<GlossaryEntry[]> {
  const entries: unknown = JSON.parse(localStorage.getItem(keyOf(userId)) ?? '[]');
  if (!Array.isArray(entries)) throw new Error('Invalid glossary');
  return entries as GlossaryEntry[];
}

export async function writeGlossary(userId: string, entries: GlossaryEntry[]): Promise<void> {
  localStorage.setItem(keyOf(userId), JSON.stringify(entries));
}
