import { foldWord, WORD_CATEGORIES } from '@/lib/glossary';

// The RAE has no open API: this unofficial service serves the contents of its dictionary. Without a key it
// allows 10 searches a minute and 100 a day for each connection. Only the word leaves the phone.
const RAE_API = 'https://rae-api.com/api/words/';
const TIMEOUT_MS = 10000;
const MAX_SYNONYMS = 5;

export type RaeSense = { word: string; meaning: string; category: string; example: string; synonyms: string[] };
/**
 * `senses` is empty when the dictionary does not have the word; then there may be `suggestions`.
 * `corrected` is the word the senses are of, when it is not the one that was asked.
 */
export type RaeResult = { senses: RaeSense[]; suggestions: string[]; corrected: string | null };

export class RaeError extends Error {
  readonly limited: boolean;
  constructor(limited: boolean) {
    super(limited ? 'RAE limit reached' : 'RAE lookup failed');
    this.limited = limited;
  }
}

type ApiSense = {
  category_labels?: string[] | null;
  description?: string | null;
  examples?: string[] | null;
  synonyms?: string[] | null;
};
type ApiBody = {
  data?: { meanings?: { lemma?: string | null; senses?: ApiSense[] | null }[] | null } | null;
  suggestions?: string[] | null;
};

// «efímero, efímera» → «efímero»
const firstForm = (text: string) => text.split(',')[0].trim();

function categoryOf(labels: string[] | null | undefined): string {
  const label = labels?.[0]?.toLowerCase() ?? '';
  return WORD_CATEGORIES.find((c) => label.startsWith(c)) ?? '';
}

/**
 * What the dictionary of the RAE says about a word. A misspelt one is corrected if there is no doubt: a single
 * suggestion, or one that only differs in accents. Throws RaeError if the dictionary cannot be asked.
 */
export async function lookupWord(text: string): Promise<RaeResult> {
  const result = await ask(text);
  const { suggestions } = result;
  const corrected =
    suggestions.length === 1 ? suggestions[0] : suggestions.find((s) => foldWord(s) === foldWord(text));
  if (!corrected) return result;
  try {
    const { senses } = await ask(corrected);
    return senses.length ? { senses, suggestions: [], corrected } : result;
  } catch {
    // The reader can still try the suggestion later.
    return result;
  }
}

/** One question to the API, which answers 404 with its suggestions when it does not have the word. */
async function ask(text: string): Promise<RaeResult> {
  const word = text.trim().toLowerCase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(RAE_API + encodeURIComponent(word), { signal: controller.signal });
    if (!res.ok && res.status !== 404) throw new RaeError(res.status === 429);
    const body = (await res.json()) as ApiBody;
    if (!res.ok) return { senses: [], suggestions: body.suggestions ?? [], corrected: null };
    const senses = (body.data?.meanings ?? []).flatMap(({ lemma, senses: list }) =>
      (list ?? []).flatMap((s): RaeSense[] => {
        const meaning = s.description?.trim();
        if (!meaning) return [];
        return [
          {
            word: firstForm(lemma ?? '') || word,
            meaning,
            category: categoryOf(s.category_labels),
            example: s.examples?.[0]?.trim() ?? '',
            synonyms: [...new Set((s.synonyms ?? []).map(firstForm).filter(Boolean))].slice(0, MAX_SYNONYMS),
          },
        ];
      }),
    );
    return { senses, suggestions: [], corrected: null };
  } catch (e) {
    throw e instanceof RaeError ? e : new RaeError(false);
  } finally {
    clearTimeout(timer);
  }
}
