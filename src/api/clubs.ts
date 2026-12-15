import { useCallback, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { ApiError, apiDelete, apiPatch, apiPost, useApiGet } from './client';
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
