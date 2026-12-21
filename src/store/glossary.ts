import { useEffect } from 'react';
import { useAuth } from '@clerk/expo';
import { create } from 'zustand';
import { sameWord, type GlossaryEntry } from '@/lib/glossary';
import { readGlossary, writeGlossary } from '@/lib/glossaryFile';

export type NewWord = Pick<GlossaryEntry, 'word' | 'meaning' | 'category' | 'example' | 'synonyms'>;

interface GlossaryState {
  userId: string | null;
  status: 'loading' | 'ready' | 'error';
  entries: GlossaryEntry[];
  load: (userId: string) => Promise<void>;
  add: (word: NewWord) => Promise<'saved' | 'duplicate' | 'failed'>;
  /** Both answer whether the change was saved. */
  toggleFavorite: (id: string) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
}

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

// Changes are saved one after another: each one starts from what the previous one left.
let queue: Promise<unknown> = Promise.resolve();

export const useGlossaryStore = create<GlossaryState>((set, get) => {
  /** Saves what `update` returns, unless it returns null (nothing to change). */
  const change = (update: (entries: GlossaryEntry[]) => GlossaryEntry[] | null): Promise<boolean> => {
    const { userId } = get();
    const run = queue.then(async () => {
      const { status, entries, userId: current } = get();
      if (!userId || current !== userId || status !== 'ready') return false;
      const next = update(entries);
      if (!next) return false;
      try {
        await writeGlossary(userId, next);
      } catch (e) {
        console.warn('The glossary could not be saved', e);
        return false;
      }
      if (get().userId === userId) set({ entries: next });
      return true;
    });
    queue = run;
    return run;
  };

  return {
    userId: null,
    status: 'loading',
    entries: [],
    load: async (userId) => {
      set({ userId, status: 'loading', entries: [] });
      await queue;
      try {
        const entries = await readGlossary(userId);
        if (get().userId === userId) set({ status: 'ready', entries });
      } catch {
        if (get().userId === userId) set({ status: 'error' });
      }
    },
    add: async (word) => {
      let duplicate = false;
      const saved = await change((entries) => {
        duplicate = entries.some((e) => sameWord(e.word, word.word));
        if (duplicate) return null;
        const entry: GlossaryEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          word: capitalize(word.word.trim()),
          meaning: word.meaning.trim(),
          category: word.category,
          example: word.example.trim(),
          synonyms: word.synonyms,
          favorite: false,
          createdAt: new Date().toISOString(),
        };
        return [...entries, entry];
      });
      return duplicate ? 'duplicate' : saved ? 'saved' : 'failed';
    },
    toggleFavorite: (id) =>
      change((entries) => entries.map((e) => (e.id === id ? { ...e, favorite: !e.favorite } : e))),
    remove: (id) => change((entries) => entries.filter((e) => e.id !== id)),
  };
});

/** The signed-in reader's glossary, read from the phone the first time it is needed. */
export function useGlossary() {
  const { userId } = useAuth();
  const store = useGlossaryStore();
  const { load } = store;
  const mine = !!userId && store.userId === userId;
  useEffect(() => {
    if (userId && !mine) void load(userId);
  }, [userId, mine, load]);
  return {
    ...store,
    status: mine ? store.status : ('loading' as const),
    entries: mine ? store.entries : [],
    reload: () => {
      if (userId) void load(userId);
    },
  };
}
