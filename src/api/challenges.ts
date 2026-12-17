import { useCallback, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { apiDelete, apiPost, useApiGet } from './client';
import type { UserChallengeType } from '@/lib/userChallenges';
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

export type ChallengeAudience = 'todos' | 'expertos' | 'club' | 'comunidad';

/** Coin of a challenge's reward (`narra_tier`). */
export type NarraTier = 'bronce' | 'plata' | 'oro';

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
  /** Picture uploaded by the creator of a community challenge, shown instead of `art`; null otherwise. */
  imageUrl?: string | null;
  /** Narras it gives when completed. */
  reward: number;
  /** Coin of the reward. */
  tier: NarraTier;
  target: number;
  progress: number;
  /** The reader picks which finished books count. */
  manual: boolean;
  status: 'active' | 'completed';
  /** Last day ('YYYY-MM-DD') of a community challenge; null for Narrathia's own. */
  endsOn: string | null;
  /** Names of the genres of a «libros de un género» challenge. */
  genreNames: string[] | null;
  /** Who created a community challenge; null for Narrathia's own. */
  createdBy: { username: string; displayName: string } | null;
  /** The signed-in user created it (and may delete it). */
  isMine: boolean;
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

/** A new community challenge (POST /api/challenge-board). */
export type NewChallenge = {
  title: string;
  description: string;
  type: UserChallengeType;
  targetValue: number;
  /** Only for genre_books; null otherwise. */
  genreSlugs: string[] | null;
  months: number;
  /** A picture already uploaded (useUploadImage, kind `challenge`); left out for the illustration. */
  imageUrl?: string;
};

/** Creates a public challenge; readers may create one a month (the API answers 429 past that). */
export function useCreateChallenge() {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [creating, setCreating] = useState(false);

  /** Resolves with the new challenge's id. Rejects with an ApiError when it fails. */
  const create = useCallback(async (challenge: NewChallenge) => {
    setCreating(true);
    try {
      const { id } = await apiPost<{ id: string }>(
        `/api/challenge-board?today=${today()}`,
        { ...challenge, title: challenge.title.trim(), description: challenge.description.trim() },
        await getTokenRef.current(),
      );
      markDataChanged();
      return id;
    } finally {
      setCreating(false);
    }
  }, []);

  return { create, creating };
}

/** Deletes a community challenge of the signed-in user's (409 once someone else has completed it). */
export function useDeleteChallenge(id: string) {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [deleting, setDeleting] = useState(false);

  const remove = useCallback(async () => {
    setDeleting(true);
    try {
      await apiDelete(`/api/challenge-board/${id}`, await getTokenRef.current());
      markDataChanged();
    } finally {
      setDeleting(false);
    }
  }, [id]);

  return { remove, deleting };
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

/** A reader in the standings of the annual challenge «Más libros leídos del año». */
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
