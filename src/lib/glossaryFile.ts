import { File, Paths } from 'expo-file-system';
import type { GlossaryEntry } from './glossary';

// The glossary lives only on this phone, in one file per account.
const fileOf = (userId: string, suffix = '') => new File(Paths.document, `glosario-${userId}.json${suffix}`);

/** The words saved by this account on this phone. Throws if the file cannot be read, so nobody writes over it. */
export async function readGlossary(userId: string): Promise<GlossaryEntry[]> {
  const file = fileOf(userId);
  // Only the temporary copy is left if the app died while replacing the file.
  const source = file.exists ? file : fileOf(userId, '.tmp');
  if (!source.exists) return [];
  const entries: unknown = JSON.parse(await source.text());
  if (!Array.isArray(entries)) throw new Error('Invalid glossary file');
  return entries as GlossaryEntry[];
}

/** Writes a temporary file first, so a failure halfway never damages the saved words. */
export async function writeGlossary(userId: string, entries: GlossaryEntry[]): Promise<void> {
  const temporary = fileOf(userId, '.tmp');
  await temporary.write(JSON.stringify(entries));
  await temporary.move(fileOf(userId), { overwrite: true });
}
