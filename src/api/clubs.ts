import { useCallback, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { ApiError, apiDelete, apiPatch, apiPost, apiPut, useApiGet } from './client';
import { markDataChanged } from '@/lib/dataVersion';

/** Longest club name and description the API accepts. */
export const MAX_CLUB_NAME = 80;
export const MAX_CLUB_DESCRIPTION = 500;

export type ClubBook = { id: string; title: string; author: string; coverUrl: string | null };

export type Club = {
  id: string;
  name: string;
  description: string | null;
  coverUrl: string | null;
  isPublic: boolean;
  memberCount: number;
  isMember: boolean;
  currentBook: ClubBook | null;
  createdAt: string;
};

export type ClubDetail = Club & { creatorId: string; myRole: 'admin' | 'member' | null };

type Page<T> = { items: T[]; total: number; limit: number; offset: number };

/** The clubs the user belongs to (`mine`) or the other clubs they can join, newest first. */
export function useClubs(mine: boolean) {
  return useApiGet<Page<Club>>(`/api/clubs?mine=${mine}&limit=50`);
}

/** One club, with joining and leaving. Both refresh the club once the API answers. */
export function useClub(id: string) {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const path = `/api/clubs/${encodeURIComponent(id)}`;
  const club = useApiGet<ClubDetail>(path);
  const [busy, setBusy] = useState(false);
  const { refresh } = club;

  /** Joins the club. Being a member already counts as joined. Rejects with an ApiError when it fails. */
  const join = useCallback(async () => {
    setBusy(true);
    try {
      await apiPost(`${path}/members`, {}, await getTokenRef.current()).catch((e) => {
        if (!(e instanceof ApiError && e.status === 409)) throw e;
      });
      markDataChanged();
      refresh();
    } finally {
      setBusy(false);
    }
  }, [path, refresh]);

  /** Leaves the club (`userId` is the signed-in user's id). Rejects with an ApiError when it fails. */
  const leave = useCallback(
    async (userId: string) => {
      setBusy(true);
      try {
        await apiDelete(`${path}/members/${encodeURIComponent(userId)}`, await getTokenRef.current());
        markDataChanged();
        refresh();
      } finally {
        setBusy(false);
      }
    },
    [path, refresh],
  );

  return { ...club, join, leave, busy };
}

/** Creates clubs; the creator becomes their admin. */
export function useCreateClub() {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [creating, setCreating] = useState(false);

  /** Creates a club. Rejects with an ApiError when it fails. */
  const create = useCallback(async (name: string, description: string, coverUrl: string | null = null) => {
    setCreating(true);
    try {
      const club = await apiPost<ClubDetail>(
        '/api/clubs',
        { name: name.trim(), description: description.trim() || null, coverUrl },
        await getTokenRef.current(),
      );
      markDataChanged();
      return club;
    } finally {
      setCreating(false);
    }
  }, []);

  return { create, creating };
}

/** Changes to a club: only the fields given are sent. */
export type ClubChanges = { name?: string; description?: string; coverUrl?: string | null };

/** Edits a club's name, description and emblem (club admins only). */
export function useEditClub(id: string) {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [saving, setSaving] = useState(false);

  /** Saves the changes and answers with the updated club. Rejects with an ApiError when it fails. */
  const save = useCallback(
    async (changes: ClubChanges) => {
      const body: Record<string, unknown> = {};
      if (changes.name !== undefined) body.name = changes.name.trim();
      if (changes.description !== undefined) body.description = changes.description.trim() || null;
      if (changes.coverUrl !== undefined) body.coverUrl = changes.coverUrl;
      setSaving(true);
      try {
        const club = await apiPatch<ClubDetail>(`/api/clubs/${encodeURIComponent(id)}`, body, await getTokenRef.current());
        markDataChanged();
        return club;
      } finally {
        setSaving(false);
      }
    },
    [id],
  );

  return { save, saving };
}

/** One book a club has read or is reading. */
export type ClubBookEntry = {
  id: string;
  isCurrent: boolean;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  book: ClubBook;
};

/** The books of a club (the first 50); `past` holds those it is no longer reading, newest first. */
export function useClubHistory(id: string) {
  const result = useApiGet<Page<ClubBookEntry>>(`/api/clubs/${encodeURIComponent(id)}/books?limit=50`);
  const past = result.state === 'ready' ? result.data.items.filter((e) => !e.isCurrent) : [];
  return { ...result, past };
}

/** Sets or clears the club's current book (club admins only). */
export function useSetClubBook(id: string) {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [saving, setSaving] = useState(false);

  /** Makes `bookId` the club's current book (null = none) and answers with the club. Rejects with an ApiError. */
  const setBook = useCallback(
    async (bookId: string | null) => {
      setSaving(true);
      try {
        const club = await apiPut<ClubDetail>(
          `/api/clubs/${encodeURIComponent(id)}/current-book`,
          { bookId },
          await getTokenRef.current(),
        );
        markDataChanged();
        return club;
      } finally {
        setSaving(false);
      }
    },
    [id],
  );

  return { setBook, saving };
}
