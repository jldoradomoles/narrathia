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

export type ChallengeAudience = 'todos' | 'expertos' | 'club';

/** A challenge of the Retos tab with the reader's progress (GET /api/challenge-board). */
export type BoardChallenge = {
  id: string;
  title: string;
  description: string | null;
  type: string;
  audience: ChallengeAudience;
  /** Starts again every month; its progress counts only this month. */
  isMonthly: boolean;
  /** Illustration key (`ChallengeArt`). */
  art: string | null;
  /** Narras it gives when completed. */
  reward: number;
  target: number;
  progress: number;
  /** The reader picks which finished books count. */
  manual: boolean;
  status: 'active' | 'completed';
};

export type ChallengeBook = { id: string; title: string; author: string; coverUrl: string | null };

/** The reader's day, so the server's month follows their time zone. */
const today = () => toIsoDay(new Date());

/** Every challenge of the Retos tab, with the signed-in user's progress. */
export function useChallengeBoard() {
  return useApiGet<{ items: BoardChallenge[] }>(`/api/challenge-board?today=${today()}`);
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
