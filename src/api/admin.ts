import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { markDataChanged } from '@/lib/dataVersion';
import { apiDelete, apiDeleteJson, apiGet, apiPatch, apiPut, useApiGet } from './client';
import type { BookDetail, BookType } from './books';

// ─── Types (answers of /api/admin/…) ───────────────────────────────────────

export type AdminPerson = { id: string; username: string; displayName: string };

export type AdminPost = {
  id: string;
  title: string | null;
  content: string;
  imageUrl: string | null;
  createdAt: string;
  commentCount: number;
  club: { id: string; name: string } | null;
  user: AdminPerson | null;
};

export type AdminComment = {
  id: string;
  content: string;
  createdAt: string;
  post: { id: string; title: string | null; excerpt: string };
  user: AdminPerson | null;
};

export type AdminChallenge = {
  id: string;
  title: string;
  description: string | null;
  createdAt: string;
  startsOn: string | null;
  endsOn: string | null;
  imageUrl: string | null;
  completedCount: number;
  creator: AdminPerson | null;
};

export type AdminUser = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: 'user' | 'admin';
  bannedAt: string | null;
  createdAt: string;
};

export type AdminUserDetail = AdminUser & {
  banReason: string | null;
  counts: { posts: number; comments: number; booksRead: number; clubs: number; challenges: number };
};

export const BOOK_GAPS = ['cover', 'pages', 'synopsis', 'publisher', 'genres', 'isbn'] as const;
export type BookGap = (typeof BOOK_GAPS)[number];

/** How each gap is named in the panel («Sin portada», «Falta: portada»). */
export const BOOK_GAP_LABELS: Record<BookGap, string> = {
  cover: 'portada',
  pages: 'páginas',
  synopsis: 'sinopsis',
  publisher: 'editorial',
  genres: 'género',
  isbn: 'ISBN',
};

export type AdminBook = {
  id: string;
  title: string;
  author: string;
  type: BookType;
  isbn: string | null;
  synopsis: string | null;
  coverUrl: string | null;
  pageCount: number | null;
  publishedDate: string | null;
  publisher: string | null;
  language: string;
  genres: { slug: string; name: string }[];
  missing: BookGap[];
};

/** Body of PATCH /api/admin/books/:id: only the fields that changed. */
export type BookPatch = Partial<{
  title: string;
  author: string;
  type: BookType;
  isbn: string | null;
  synopsis: string | null;
  coverUrl: string | null;
  pageCount: number | null;
  publishedDate: string | null;
  publisher: string | null;
  language: string;
  genres: string[];
}>;

export type AdminActionKind = 'delete_post' | 'delete_comment' | 'delete_challenge' | 'ban_user' | 'unban_user' | 'edit_book';

export type AdminAction = {
  id: string;
  action: AdminActionKind | string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown>;
  createdAt: string;
  admin: AdminPerson | null;
};

export const ADMIN_ACTION_LABELS: Record<AdminActionKind, string> = {
  delete_post: 'Borró un mensaje',
  delete_comment: 'Borró un comentario',
  delete_challenge: 'Borró un reto',
  ban_user: 'Baneó a un usuario',
  unban_user: 'Quitó el baneo',
  edit_book: 'Editó un libro',
};

// ─── Lists ─────────────────────────────────────────────────────────────────

const PAGE = 20;
type Page<T> = { items: T[]; total: number; limit: number; offset: number };

export type AdminList<T> = {
  state: 'loading' | 'error' | 'ready';
  items: T[];
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
  reload: () => void;
  /** Takes an item off the list (after deleting it) without asking the API again. */
  remove: (id: string) => void;
  /** Replaces an item (after changing it) without asking the API again. */
  replace: (item: T) => void;
};

/** Pages of an admin list (`path` with its query, without limit or offset), 20 at a time. */
export function useAdminList<T extends { id: string }>(path: string): AdminList<T> {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [state, setState] = useState<'loading' | 'error' | 'ready'>('loading');
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pathRef = useRef(path);
  pathRef.current = path;

  const url = (offset: number) => `${path}${path.includes('?') ? '&' : '?'}limit=${PAGE}&offset=${offset}`;

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    (async () => {
      try {
        const page = await apiGet<Page<T>>(url(0), await getTokenRef.current());
        if (cancelled) return;
        setItems(page.items);
        setTotal(page.total);
        setState('ready');
      } catch {
        if (!cancelled) setState('error');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, attempt]);

  const loadMore = useCallback(async () => {
    if (loadingMore) return;
    const from = path;
    setLoadingMore(true);
    try {
      const page = await apiGet<Page<T>>(url(items.length), await getTokenRef.current());
      if (pathRef.current !== from) return;
      setItems((prev) => [...prev, ...page.items.filter((i) => !prev.some((p) => p.id === i.id))]);
      setTotal(page.total);
    } catch {
      // The button stays: the admin can try again.
    } finally {
      setLoadingMore(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, items.length, loadingMore]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    setTotal((t) => Math.max(t - 1, 0));
  }, []);
  const replace = useCallback((item: T) => setItems((prev) => prev.map((i) => (i.id === item.id ? item : i))), []);

  return { state, items, hasMore: items.length < total, loadingMore, loadMore, reload, remove, replace };
}

const withQuery = (base: string, params: Record<string, string | null | undefined>) => {
  const query = Object.entries(params)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`)
    .join('&');
  return query ? `${base}?${query}` : base;
};

export const useAdminPosts = (q: string) => useAdminList<AdminPost>(withQuery('/api/admin/posts', { q: q.trim() }));
export const useAdminComments = (q: string) => useAdminList<AdminComment>(withQuery('/api/admin/comments', { q: q.trim() }));
export const useAdminChallenges = (q: string) =>
  useAdminList<AdminChallenge>(withQuery('/api/admin/challenges', { q: q.trim() }));
export const useAdminUsers = (q: string, bannedOnly: boolean) =>
  useAdminList<AdminUser>(withQuery('/api/admin/users', { q: q.trim(), banned: bannedOnly ? '1' : null }));
export const useAdminBooks = (missing: BookGap | 'any' | null, q: string) =>
  useAdminList<AdminBook>(withQuery('/api/admin/books', { missing, q: q.trim() }));
export const useAdminActions = () => useAdminList<AdminAction>('/api/admin/actions');

/** One user's details for the panel. */
export const useAdminUser = (id: string) => useApiGet<AdminUserDetail>(`/api/admin/users/${id}`);

// ─── Actions ───────────────────────────────────────────────────────────────

/** What an admin can change. Each call rejects with an ApiError when the API refuses it. */
export function useAdminActionsApi() {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [busy, setBusy] = useState(false);

  const run = useCallback(async <R,>(send: (token: string | null) => Promise<R>): Promise<R> => {
    setBusy(true);
    try {
      const result = await send(await getTokenRef.current());
      markDataChanged();
      return result;
    } finally {
      setBusy(false);
    }
  }, []);

  return {
    busy,
    deletePost: useCallback((id: string) => run((t) => apiDelete(`/api/admin/posts/${id}`, t)), [run]),
    deleteComment: useCallback((id: string) => run((t) => apiDelete(`/api/admin/comments/${id}`, t)), [run]),
    deleteChallenge: useCallback((id: string) => run((t) => apiDelete(`/api/admin/challenges/${id}`, t)), [run]),
    ban: useCallback(
      (id: string, reason?: string) =>
        run((t) => apiPut<AdminUserDetail>(`/api/admin/users/${id}/ban`, { reason: reason?.trim() || null }, t)),
      [run],
    ),
    unban: useCallback((id: string) => run((t) => apiDeleteJson<AdminUserDetail>(`/api/admin/users/${id}/ban`, t)), [run]),
    editBook: useCallback((id: string, patch: BookPatch) => run((t) => apiPatch<AdminBookDetail>(`/api/admin/books/${id}`, patch, t)), [run]),
  };
}

/** A book as GET /api/books/:id answers it, with the fields the panel edits. */
export type AdminBookDetail = Omit<BookDetail, 'publishedDate'> & {
  isbn: string | null;
  publisher: string | null;
  language: string;
  publishedDate: string | null;
};

/** The book the panel edits (the public GET /api/books/:id). */
export const useAdminBook = (id: string) => useApiGet<AdminBookDetail>(`/api/books/${id}`);
