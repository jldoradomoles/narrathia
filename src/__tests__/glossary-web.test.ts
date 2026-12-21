import { readGlossary, writeGlossary } from '@/lib/glossaryFile.web';
import type { GlossaryEntry } from '@/lib/glossary';

// expo-file-system does nothing in Expo web, so there the words go to the browser's storage.
const store = new Map<string, string>();
const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
beforeAll(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
  });
});
afterAll(() => {
  if (original) Object.defineProperty(globalThis, 'localStorage', original);
  else delete (globalThis as { localStorage?: unknown }).localStorage;
});

it('keeps the words of each account in the browser', async () => {
  const words = [{ id: '1', word: 'Burro' }] as GlossaryEntry[];
  expect(await readGlossary('ana')).toEqual([]);
  await writeGlossary('ana', words);
  expect(await readGlossary('ana')).toEqual(words);
  expect(await readGlossary('luis')).toEqual([]);
});
