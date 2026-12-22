import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { ApiError, apiDelete, apiGet, apiPost, useApiGet } from './client';
import { markDataChanged } from '@/lib/dataVersion';

export type PostCategory = 'recomendaciones' | 'preguntas' | 'varios';

export const POST_CATEGORIES: { value: PostCategory; label: string }[] = [
  { value: 'recomendaciones', label: 'Recomendaciones' },
  { value: 'preguntas', label: 'Preguntas' },
  { value: 'varios', label: 'Varios' },
];

/** The forum's filters, after «Todos». «Varios» is not one: a message sent with no filter chosen goes there. */
export const FORUM_FILTERS = POST_CATEGORIES.filter((c) => c.value !== 'varios');

export type ForumUser = { id: string; username: string; displayName: string; avatarUrl: string | null };

export type ForumPost = {
  id: string;
  title: string | null;
  content: string;
  category: PostCategory;
  clubId: string | null;
  bookId: string | null;
  /** Image uploaded with the message (POST /api/uploads, kind `post`), or null. */
  imageUrl: string | null;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  createdAt: string;
  user: ForumUser;
};

export type ForumComment = { id: string; postId: string; content: string; createdAt: string; user: ForumUser };

type Page<T> = { items: T[]; total: number; limit: number; offset: number };

const PAGE_SIZE = 20;

/** Likes or unlikes a post (the API toggles it) and answers with its new state. */
export function togglePostLike(postId: string, token: string | null) {
  return apiPost<{ liked: boolean; likeCount: number }>(`/api/posts/${encodeURIComponent(postId)}/like`, {}, token);
}

/** A post with its like flipped, before the API answers. */
export const withLikeFlipped = (p: ForumPost): ForumPost => ({
  ...p,
  likedByMe: !p.likedByMe,
  likeCount: Math.max(0, p.likeCount + (p.likedByMe ? -1 : 1)),
});

type ForumState =
  | { state: 'loading' }
  | { state: 'error'; status: number }
  | { state: 'ready'; items: ForumPost[]; total: number };

/** Which posts a forum shows: a club's wall (`clubId`) or the global forum, optionally by `category`. */
export type ForumFilter = { category?: PostCategory | null; clubId?: string };

/**
 * A forum, newest first, 20 posts at a time: the global one filtered by `category` (none = every category),
 * or a club's wall. Also publishes, likes and deletes posts, updating the list in place.
 */
export function useForum({ category = null, clubId }: ForumFilter) {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [result, setResult] = useState<ForumState>({ state: 'loading' });
  const [attempt, setAttempt] = useState({ n: 0, silent: false });
  const [loadingMore, setLoadingMore] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const generation = useRef(0);

  const pagePath = useCallback(
    (offset: number) =>
      `/api/posts?${clubId ? `clubId=${encodeURIComponent(clubId)}&` : ''}${category ? `category=${category}&` : ''}` +
      `limit=${PAGE_SIZE}&offset=${offset}`,
    [category, clubId],
  );

  useEffect(() => {
    const current = ++generation.current;
    if (!attempt.silent) setResult({ state: 'loading' });
    (async () => {
      try {
        const page = await apiGet<Page<ForumPost>>(pagePath(0), await getTokenRef.current());
        if (current === generation.current) setResult({ state: 'ready', items: page.items, total: page.total });
      } catch (e) {
        const status = e instanceof ApiError ? e.status : 0;
        if (current === generation.current) {
          setResult((prev) => (attempt.silent && prev.state === 'ready' ? prev : { state: 'error', status }));
        }
      }
    })();
  }, [pagePath, attempt]);

  const reload = useCallback(() => setAttempt((a) => ({ n: a.n + 1, silent: false })), []);
  const refresh = useCallback(() => setAttempt((a) => ({ n: a.n + 1, silent: true })), []);

  const updateItems = (change: (items: ForumPost[], total: number) => { items: ForumPost[]; total: number }) =>
    setResult((prev) => (prev.state === 'ready' ? { state: 'ready', ...change(prev.items, prev.total) } : prev));

  const hasMore = result.state === 'ready' && result.items.length < result.total;
  const offset = result.state === 'ready' ? result.items.length : 0;

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore) return;
    const current = generation.current;
    setLoadingMore(true);
    try {
      const page = await apiGet<Page<ForumPost>>(pagePath(offset), await getTokenRef.current());
      if (current !== generation.current) return;
      updateItems((items) => {
        const known = new Set(items.map((p) => p.id));
        return { items: [...items, ...page.items.filter((p) => !known.has(p.id))], total: page.total };
      });
    } catch {
      // Keep what is on screen; scrolling again retries.
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, offset, pagePath]);

  /** Publishes a message, with an optional title and image (already uploaded). Rejects with an ApiError when it fails. */
  const publish = useCallback(
    async (content: string, postCategory: PostCategory, title?: string, imageUrl?: string) => {
      setPublishing(true);
      try {
        const body = {
          ...(title?.trim() ? { title: title.trim() } : {}),
          content,
          category: postCategory,
          ...(clubId ? { clubId } : {}),
          ...(imageUrl ? { imageUrl } : {}),
        };
        const created = await apiPost<ForumPost>('/api/posts', body, await getTokenRef.current());
        markDataChanged();
        if (!category || created.category === category) {
          updateItems((items, total) => ({ items: [created, ...items], total: total + 1 }));
        }
        return created;
      } finally {
        setPublishing(false);
      }
    },
    [category, clubId],
  );

  /** Likes or unlikes a post at once, and puts it back if the API fails. */
  const toggleLike = useCallback(async (postId: string) => {
    const patch = (change: (p: ForumPost) => ForumPost) =>
      updateItems((items, total) => ({ items: items.map((p) => (p.id === postId ? change(p) : p)), total }));
    patch(withLikeFlipped);
    try {
      const answer = await togglePostLike(postId, await getTokenRef.current());
      patch((p) => ({ ...p, likedByMe: answer.liked, likeCount: answer.likeCount }));
    } catch {
      patch(withLikeFlipped);
    }
  }, []);

  /** Deletes one of the user's posts. Rejects with an ApiError when it fails. */
  const remove = useCallback(async (postId: string) => {
    await apiDelete(`/api/posts/${encodeURIComponent(postId)}`, await getTokenRef.current());
    markDataChanged();
    updateItems((items, total) => ({ items: items.filter((p) => p.id !== postId), total: Math.max(0, total - 1) }));
  }, []);

  return { ...result, hasMore, loadingMore, loadMore, reload, refresh, publish, publishing, toggleLike, remove };
}

/** One forum post with its comments (the first 50), for the conversation screen. */
export function usePostThread(postId: string) {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const id = encodeURIComponent(postId);
  const post = useApiGet<ForumPost>(`/api/posts/${id}`);
  const comments = useApiGet<Page<ForumComment>>(`/api/posts/${id}/comments?limit=50`);
  // Local changes made on this screen, on top of what was loaded.
  const [postPatch, setPostPatch] = useState<Partial<ForumPost>>({});
  const [added, setAdded] = useState<ForumComment[]>([]);
  const [sending, setSending] = useState(false);

  const current: ForumPost | undefined = post.state === 'ready' ? { ...post.data, ...postPatch } : undefined;

  const toggleLike = useCallback(async () => {
    if (!current) return;
    const before = { likedByMe: current.likedByMe, likeCount: current.likeCount };
    const flipped = withLikeFlipped(current);
    setPostPatch((p) => ({ ...p, likedByMe: flipped.likedByMe, likeCount: flipped.likeCount }));
    try {
      const answer = await togglePostLike(postId, await getTokenRef.current());
      setPostPatch((p) => ({ ...p, likedByMe: answer.liked, likeCount: answer.likeCount }));
      markDataChanged();
    } catch {
      setPostPatch((p) => ({ ...p, ...before }));
    }
  }, [current, postId]);

  /** Adds a comment. Rejects with an ApiError when it fails. */
  const addComment = useCallback(
    async (content: string) => {
      setSending(true);
      try {
        const created = await apiPost<ForumComment>(`/api/posts/${id}/comments`, { content }, await getTokenRef.current());
        setAdded((list) => [...list, created]);
        setPostPatch((p) => ({ ...p, commentCount: (p.commentCount ?? current?.commentCount ?? 0) + 1 }));
        markDataChanged();
      } finally {
        setSending(false);
      }
    },
    [id, current?.commentCount],
  );

  const reload = useCallback(() => {
    setPostPatch({});
    setAdded([]);
    post.reload();
    comments.reload();
  }, [post, comments]);

  const commentList =
    comments.state === 'ready'
      ? [...comments.data.items, ...added.filter((c) => !comments.data.items.some((i) => i.id === c.id))]
      : undefined;

  return {
    post: current,
    postState: post.state,
    comments: commentList,
    commentsState: comments.state,
    toggleLike,
    addComment,
    sending,
    reload,
  };
}
