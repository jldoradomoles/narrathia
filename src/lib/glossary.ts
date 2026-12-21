/** A word of the reader's own glossary. */
export type GlossaryEntry = {
  id: string;
  word: string;
  meaning: string;
  /** One of WORD_CATEGORIES, or empty. */
  category: string;
  example: string;
  synonyms: string[];
  favorite: boolean;
  createdAt: string;
};

export const WORD_CATEGORIES = [
  'sustantivo',
  'adjetivo',
  'verbo',
  'adverbio',
  'pronombre',
  'preposición',
  'conjunción',
  'interjección',
  'locución',
] as const;

/** Lower case without accents, keeping the ñ: «año» and «ano» are not the same word. */
export const foldWord = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/(?!n\u0303)([a-z])[\u0300-\u036f]+/g, '$1')
    .normalize('NFC');

/** Accents do tell words apart here («papa» and «papá»); capitals do not. */
export const sameWord = (a: string, b: string) =>
  a.trim().toLowerCase().normalize('NFC') === b.trim().toLowerCase().normalize('NFC');

/** The words that match the search in their word, meaning or synonyms, in alphabetical order. */
export function searchGlossary(entries: GlossaryEntry[], query: string, favoritesOnly: boolean): GlossaryEntry[] {
  const q = foldWord(query);
  return entries
    .filter((e) => !favoritesOnly || e.favorite)
    .filter((e) => !q || [e.word, e.meaning, ...e.synonyms].some((text) => foldWord(text).includes(q)))
    .sort((a, b) => a.word.localeCompare(b.word, 'es'));
}

export const parseSynonyms = (text: string) => [
  ...new Set(
    text
      .split(',')
      .map((s) => s.trim().replace(/\.$/, ''))
      .filter(Boolean),
  ),
];
