import { useCallback, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { apiDelete, apiPost, useApiGet } from './client';
import { markDataChanged } from '@/lib/dataVersion';
import { toIsoDay } from '@/lib/dates';
import { currentMonthKey } from '@/lib/diaryMonth';

export type UserChallenge = {
  id: string;
  status: 'active' | 'completed' | 'failed' | 'abandoned';
  progress: number;
  challenge: { id: string; title: string; type: string; targetValue: number };
};

/** Loads the challenges the signed-in user is currently taking part in. */
export function useMyActiveChallenges() {
  return useApiGet<{ items: UserChallenge[]; total: number }>('/api/user-challenges?status=active');
}

/** Coin of a challenge's reward (`narra_tier`). */
export type NarraTier = 'bronce' | 'plata' | 'oro';

/** A challenge of the Retos tab with the reader's progress (GET /api/challenge-board). */
export type BoardChallenge = {
  id: string;
  title: string;
  description: string | null;
  type: string;
  /** Starts again every month; its progress counts only this month. */
  isMonthly: boolean;
  /** Illustration key (`ChallengeArt`). */
  art: string | null;
  /** Narras it gives when completed. */
  reward: number;
  /** Coin of the reward. */
  tier: NarraTier;
  target: number;
  progress: number;
  /** The reader picks which finished books count. */
  manual: boolean;
  status: 'active' | 'completed';
  /** Names of the genres of a «libros de un género» challenge. */
  genreNames: string[] | null;
};

export type ChallengeBook = { id: string; title: string; author: string; coverUrl: string | null };

/** The reader's day, so the server's month follows their time zone. */
const today = () => toIsoDay(new Date());

/** Every challenge of the Retos tab, with the signed-in user's progress. */
export function useChallengeBoard() {
  return useApiGet<{ items: BoardChallenge[]; annual?: AnnualSummary | null; annualWin?: AnnualWin | null }>(
    `/api/challenge-board?today=${today()}`,
  );
}

/** One challenge of the board and, for a manual one, the books the reader picked for it. */
export function useChallenge(id: string) {
  return useApiGet<{ item: BoardChallenge; books: ChallengeBook[] }>(`/api/challenge-board/${id}?today=${today()}`);
}

/** Adds and removes the books of a manual challenge. `busy` is true while a request is on its way. */
export function useChallengeBooks(id: string) {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (send: (token: string | null) => Promise<unknown>) => {
    setBusy(true);
    try {
      await send(await getTokenRef.current());
      markDataChanged();
    } finally {
      setBusy(false);
    }
  }, []);

  const add = useCallback(
    (bookId: string) => run((token) => apiPost(`/api/challenge-board/${id}/books?today=${today()}`, { bookId }, token)),
    [id, run],
  );
  const remove = useCallback(
    (bookId: string) => run((token) => apiDelete(`/api/challenge-board/${id}/books/${bookId}?today=${today()}`, token)),
    [id, run],
  );
  return { add, remove, busy };
}

export type RankingScope = 'general' | 'group' | 'monthly';

/** A reader in the ranking. */
export type RankedReader = {
  rank: number;
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  narras: number;
  isMe: boolean;
};

/**
 * The Narras ranking: everyone, the reader's club mates («group») or this month only.
 * It holds the top readers plus the signed-in one, wherever they are.
 */
export function useRanking(scope: RankingScope) {
  const query = scope === 'monthly' ? `scope=monthly&month=${currentMonthKey()}` : `scope=${scope}`;
  return useApiGet<{ items: RankedReader[] }>(`/api/ranking?${query}`);
}

/** A reader in the standings of the annual challenge «El gran reto lector». */
export type AnnualReader = {
  position: number;
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  books: number;
  isMe: boolean;
};

export type AnnualLeader = { username: string; displayName: string; books: number };

/** GET /api/annual-ranking: the current year (Madrid); `closed` from 31 December at 12:00, Spanish time. */
export type AnnualRanking = {
  year: number;
  closed: boolean;
  /** ISO instant of the cut-off. */
  closesAt: string;
  /** Top 20 plus the signed-in reader, if they finished a book this year. */
  items: AnnualReader[];
  winner: AnnualLeader | null;
};

/** The annual challenge's card in the board. `leader` is the winner once closed. */
export type AnnualSummary = {
  year: number;
  closed: boolean;
  me: { position: number; books: number } | null;
  leader: AnnualLeader | null;
};

/** A win of the signed-in reader they have not celebrated yet. */
export type AnnualWin = { year: number; books: number };

/** The standings of the annual challenge. */
export function useAnnualRanking() {
  return useApiGet<AnnualRanking>('/api/annual-ranking');
}

/** Records that the winner has seen their celebration. Throws on failure (it will show again next time). */
export function useCelebrateAnnualWin() {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  return useCallback(async (year: number) => {
    await apiPost(`/api/annual-ranking/${year}/celebrated`, {}, await getTokenRef.current());
    markDataChanged();
  }, []);
}
