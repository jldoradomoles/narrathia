import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from './_auth';
import { applyCors } from './_cors';
import { validateEmotions } from './_emotions';
import { isValidUsername } from './_username';
import { isValidAvatarUrl } from './_avatars';
import { normalizeIsbn } from './_isbn';
import { dateOf, lookupIsbn } from './_bookLookup';
import { findSimilarBooks, giveIsbn } from './_bookMatch';
import { overRateLimit } from './_rateLimit';
import { isValidClubCover } from './_clubEmblems';
import { annualCloseAt, madridYear, yearsToClose } from './_annualReading';
import { randomUUID } from 'node:crypto';
import { del, put } from '@vercel/blob';
import { MAX_UPLOAD_BYTES, isJpeg, isOwnBlobUrl, isUploadKind, isUploadedImage, type UploadKind } from './_uploads';
import {
  challengeProgress, NARRAS_PER_ACTIVE_DAY, NARRAS_PER_BOOK, periodOf, userChallengeDescription, userChallengeEnd,
  userChallengeReward, validateUserChallenge, type BoardChallenge, type ReaderStats,
} from './_challenges';

const CHALLENGE_TYPES = [
  'books_count', 'pages_count', 'genre_variety',
  'author_variety', 'reviews_count', 'diary_entries', 'streak_days',
  'new_genre', 'genre_books', 'club_books', 'club_posts', 'manual',
] as const;

const NARRA_TIERS = ['bronce', 'plata', 'oro'] as const;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  // vercel.json rewrites /api/<path> to this function with ?path=<path>, e.g. "users/me".
  const pathArr = req.query.path;
  const segments: string[] = (Array.isArray(pathArr) ? pathArr : pathArr ? [pathArr] : [])
    .flatMap((p) => p.split('/'))
    .filter(Boolean);
  const len = segments.length;
  const [s0, s1, s2, s3] = segments;

  try {
    if (s0 === 'admin') return await handleAdmin(req, res, segments.slice(1));

    if (len === 1) {
      if (s0 === 'genres')           return handleGenres(req, res);
      if (s0 === 'coins')            return handleCoins(req, res);
      if (s0 === 'users')            return handleUsers(req, res);
      if (s0 === 'books')            return handleBooks(req, res);
      if (s0 === 'user-books')       return handleUserBooks(req, res);
      if (s0 === 'reviews')          return handleReviews(req, res);
      if (s0 === 'diary')            return handleDiary(req, res);
      if (s0 === 'challenges')       return handleChallenges(req, res);
      if (s0 === 'user-challenges')  return handleUserChallenges(req, res);
      if (s0 === 'challenge-board')  return handleChallengeBoard(req, res);
      if (s0 === 'ranking')          return handleRanking(req, res);
      if (s0 === 'annual-ranking')   return handleAnnualRanking(req, res);
      if (s0 === 'clubs')            return handleClubs(req, res);
      if (s0 === 'posts')            return handlePosts(req, res);
      if (s0 === 'uploads')          return handleUploads(req, res);
    }

    if (len === 2) {
      if (s0 === 'users' && s1 === 'me') return handleUsersMe(req, res);
      if (s0 === 'users')           { req.query.id = s1; return handleUsersId(req, res); }
      if (s0 === 'books' && s1 === 'similar') return handleBooksSimilar(req, res);
      if (s0 === 'books')           { req.query.id = s1; return handleBooksId(req, res); }
      if (s0 === 'reading')         { req.query.bookId = s1; return handleReading(req, res); }
      if (s0 === 'user-books')      { req.query.id = s1; return handleUserBooksId(req, res); }
      if (s0 === 'reviews')         { req.query.id = s1; return handleReviewsId(req, res); }
      if (s0 === 'diary' && s1 === 'summary') return handleDiarySummary(req, res);
      if (s0 === 'diary')           { req.query.id = s1; return handleDiaryId(req, res); }
      if (s0 === 'challenges')      { req.query.id = s1; return handleChallengesId(req, res); }
      if (s0 === 'user-challenges') { req.query.id = s1; return handleUserChallengesId(req, res); }
      if (s0 === 'challenge-board') { req.query.id = s1; return handleChallengeBoardId(req, res); }
      if (s0 === 'follows')         { req.query.userId = s1; return handleFollows(req, res); }
      if (s0 === 'clubs')           { req.query.id = s1; return handleClubsId(req, res); }
      if (s0 === 'posts')           { req.query.id = s1; return handlePostsId(req, res); }
      if (s0 === 'comments')        { req.query.id = s1; return handleCommentsId(req, res); }
    }

    if (len === 3) {
      if (s0 === 'annual-ranking' && s2 === 'celebrated') { req.query.year = s1; return handleAnnualCelebrated(req, res); }
      if (s0 === 'books' && s1 === 'isbn')      { req.query.isbn = s2; return handleBooksIsbn(req, res); }
      if (s0 === 'books' && s2 === 'isbn')      { req.query.id = s1; return handleBooksIdIsbn(req, res); }
      if (s0 === 'users' && s2 === 'followers') { req.query.id = s1; return handleUsersIdFollowers(req, res); }
      if (s0 === 'users' && s2 === 'following') { req.query.id = s1; return handleUsersIdFollowing(req, res); }
      if (s0 === 'clubs' && s2 === 'members')   { req.query.id = s1; return handleClubsIdMembers(req, res); }
      if (s0 === 'clubs' && s2 === 'books')     { req.query.id = s1; return handleClubsIdBooks(req, res); }
      if (s0 === 'clubs' && s2 === 'current-book') { req.query.id = s1; return handleClubsIdCurrentBook(req, res); }
      if (s0 === 'posts' && s2 === 'like')      { req.query.id = s1; return handlePostsIdLike(req, res); }
      if (s0 === 'challenge-board' && s2 === 'books') { req.query.id = s1; return handleChallengeBoardBooks(req, res); }
      if (s0 === 'posts' && s2 === 'comments')  { req.query.id = s1; return handlePostsIdComments(req, res); }
    }

    if (len === 4) {
      if (s0 === 'clubs' && s2 === 'members') { req.query.id = s1; req.query.userId = s3; return handleClubsIdMembersUserId(req, res); }
      if (s0 === 'clubs' && s2 === 'books')   { req.query.id = s1; req.query.bookId  = s3; return handleClubsIdBooksBookId(req, res); }
      if (s0 === 'challenge-board' && s2 === 'books') { req.query.id = s1; req.query.bookId = s3; return handleChallengeBoardBooks(req, res); }
    }
  } catch (err) {
    console.error('API error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }

  return res.status(404).json({ error: 'Not found' });
}

// ─── Read-only ban ─────────────────────────────────────────────────────────

/**
 * Banned users (users.banned_at) still read, but may not publish: answers 403 { error: 'banned' } and true when
 * the caller is banned. Used on every endpoint that writes content others see.
 */
async function rejectBanned(
  sql: NeonQueryFunction<false, false>, res: VercelResponse, who: { clerkId: string } | { userId: string },
): Promise<boolean> {
  const rows = 'clerkId' in who
    ? await sql`SELECT banned_at IS NOT NULL AS banned FROM users WHERE clerk_id = ${who.clerkId}`
    : await sql`SELECT banned_at IS NOT NULL AS banned FROM users WHERE id = ${who.userId}`;
  if (!rows[0]?.banned) return false;
  res.status(403).json({ error: 'banned' });
  return true;
}

// ─── Uploads ───────────────────────────────────────────────────────────────

/**
 * Deletes from Blob the images this app uploaded (`folder`) that a change or a deletion has left unused.
 * Anything else (gallery presets, other URLs, null) is ignored. A failure is only logged: the data is already saved.
 */
async function deleteUploadedImages(urls: unknown[], folder: UploadKind | UploadKind[]) {
  const folders = Array.isArray(folder) ? folder : [folder];
  const images = urls.filter((u): u is string => folders.some((f) => isUploadedImage(u as string | null, f)));
  if (images.length === 0) return;
  try { await del(images.length === 1 ? images[0] : images); }
  catch (err) { console.error('Could not delete images from Blob:', err); }
}

/** POST /api/uploads { kind, data: base64 JPEG } → { url } of the image stored in Vercel Blob. */
async function handleUploads(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  if (await rejectBanned(neon(process.env.DATABASE_URL!), res, { clerkId })) return;

  const { kind, data } = req.body ?? {};
  if (!isUploadKind(kind)) return res.status(400).json({ error: 'Invalid kind' });
  if (typeof data !== 'string' || data.length === 0) return res.status(400).json({ error: 'data must be a base64 JPEG' });
  // Base64 is 4/3 of the bytes: refuse oversized bodies before decoding them.
  if (data.length > Math.ceil((MAX_UPLOAD_BYTES * 4) / 3) + 4) return res.status(413).json({ error: 'Image too large' });
  const bytes = Buffer.from(data, 'base64');
  if (bytes.length > MAX_UPLOAD_BYTES) return res.status(413).json({ error: 'Image too large' });
  if (!isJpeg(bytes)) return res.status(400).json({ error: 'data must be a base64 JPEG' });

  const sql = neon(process.env.DATABASE_URL!);
  if (await overRateLimit(sql, clerkId, 'image-upload')) return res.status(429).json({ error: 'Too many uploads' });

  const blob = await put(`${kind}/${randomUUID()}.jpg`, bytes, {
    access: 'public',
    contentType: 'image/jpeg',
    addRandomSuffix: true,
  });
  return res.status(200).json({ url: blob.url });
}

// ─── Genres ────────────────────────────────────────────────────────────────

// Public catalogue answers, the same for every user, so Vercel's CDN may share them.
// Never set these on an answer that depends on who asks.
const CACHE_GENRES = 'public, s-maxage=86400, stale-while-revalidate=604800';
const CACHE_CATALOGUE = 'public, s-maxage=60, stale-while-revalidate=300';

async function handleGenres(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const sql = neon(process.env.DATABASE_URL!);
  const rows = await sql`SELECT id, slug, name FROM genres ORDER BY name`;
  res.setHeader('Cache-Control', CACHE_GENRES);
  return res.status(200).json(rows);
}

// ─── Coins ─────────────────────────────────────────────────────────────────

async function handleCoins(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const sql = neon(process.env.DATABASE_URL!);
  const userRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (userRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = userRows[0].id;
  const rows = await sql`SELECT tier, quantity FROM user_coins WHERE user_id = ${userId}`;
  const coins: Record<string, number> = { bronce: 0, plata: 0, oro: 0 };
  for (const row of rows) coins[row.tier] = row.quantity;
  return res.status(200).json(coins);
}

// ─── Users ─────────────────────────────────────────────────────────────────

async function handleUsers(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const { username, displayName } = req.body ?? {};
  if (!username || !displayName) return res.status(400).json({ error: 'username and displayName are required' });
  if (!isValidUsername(username)) return res.status(400).json({ error: 'Invalid username format' });
  const sql = neon(process.env.DATABASE_URL!);
  try {
    const rows = await sql`
      INSERT INTO users (clerk_id, username, display_name, level_id)
      VALUES (${clerkId}, ${username}, ${displayName},
              (SELECT id FROM reader_levels ORDER BY min_books LIMIT 1))
      RETURNING id, clerk_id, username, display_name, created_at
    `;
    return res.status(200).json(rows[0]);
  } catch (err: any) {
    if (err?.code === '23505') return res.status(409).json({ error: 'Username already taken' });
    console.error('Error creating user:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/** The signed-in user's full profile, as GET /api/users/me returns it; null if they have none. */
async function loadMe(sql: NeonQueryFunction<false, false>, clerkId: string) {
  const rows = (await sql`
    SELECT u.id, u.clerk_id, u.username, u.display_name, u.bio, u.avatar_url, u.role, u.banned_at, u.ban_reason, u.created_at,
           rl.id AS level_id, rl.slug AS level_slug, rl.name AS level_name, rl.min_books AS level_min_books,
           (SELECT MIN(nl.min_books) FROM reader_levels nl WHERE nl.min_books > rl.min_books) AS level_next_min_books,
           (SELECT COUNT(*)::int FROM user_books ub WHERE ub.user_id = u.id AND ub.status = 'finished') AS books_read,
           (SELECT COUNT(*)::int FROM user_books ub WHERE ub.user_id = u.id AND ub.status = 'want')     AS to_read,
           (SELECT COALESCE(json_agg(json_build_object('slug', g.slug, 'name', g.name) ORDER BY g.name), '[]')
              FROM user_favorite_genres ufg JOIN genres g ON g.id = ufg.genre_id
             WHERE ufg.user_id = u.id) AS favorite_genres
    FROM users u
    -- Users with no finished books yet have no cached level: fall back to the first one.
    LEFT JOIN reader_levels rl ON rl.id = COALESCE(
      u.level_id,
      (SELECT fl.id FROM reader_levels fl ORDER BY fl.min_books LIMIT 1)
    )
    WHERE u.clerk_id = ${clerkId}
  `) as Record<string, any>[];
  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    id: r.id, clerkId: r.clerk_id, username: r.username, displayName: r.display_name,
    bio: r.bio, avatarUrl: r.avatar_url, role: r.role, bannedAt: r.banned_at ?? null, banReason: r.ban_reason ?? null,
    level: r.level_id
      ? { id: r.level_id, slug: r.level_slug, name: r.level_name,
          minBooks: r.level_min_books, nextMinBooks: r.level_next_min_books ?? null }
      : null,
    stats: { booksRead: r.books_read, toRead: r.to_read },
    favoriteGenres: (r.favorite_genres ?? []) as { slug: string; name: string }[],
    createdAt: r.created_at,
  };
}

async function handleUsersMe(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'PATCH') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const sql = neon(process.env.DATABASE_URL!);
  if (req.method === 'GET') {
    const me = await loadMe(sql, clerkId);
    if (!me) return res.status(404).json({ error: 'User not found' });
    return res.status(200).json(me);
  }
  const parsed = parseUpdateMe(req.body ?? {});
  if ('error' in parsed) return res.status(400).json({ error: parsed.error });
  const { username, displayName, bio, avatarUrl, genreSlugs } = parsed;

  if (genreSlugs && genreSlugs.length > 0) {
    const known = await sql`SELECT slug FROM genres WHERE slug = ANY(${genreSlugs})`;
    if (known.length !== genreSlugs.length) return res.status(400).json({ error: 'Unknown genre' });
  }

  const queries = [
    sql`
      UPDATE users SET
        username     = ${username    !== undefined ? username    : sql.unsafe('username')},
        display_name = ${displayName !== undefined ? displayName : sql.unsafe('display_name')},
        bio          = ${bio         !== undefined ? bio         : sql.unsafe('bio')},
        avatar_url   = ${avatarUrl   !== undefined ? avatarUrl   : sql.unsafe('avatar_url')}
      WHERE clerk_id = ${clerkId}
      RETURNING id
    `,
  ];
  if (genreSlugs) {
    queries.push(sql`
      DELETE FROM user_favorite_genres
      WHERE user_id = (SELECT id FROM users WHERE clerk_id = ${clerkId})
    `);
    if (genreSlugs.length > 0) {
      queries.push(sql`
        INSERT INTO user_favorite_genres (user_id, genre_id)
        SELECT u.id, g.id FROM users u, genres g
        WHERE u.clerk_id = ${clerkId} AND g.slug = ANY(${genreSlugs})
      `);
    }
  }

  // The uploaded photo this change replaces, deleted from Blob once the new avatar is saved.
  let replacedPhoto: string | null = null;
  if (avatarUrl !== undefined) {
    const [prev] = await sql`SELECT avatar_url FROM users WHERE clerk_id = ${clerkId}`;
    const previous: string | null = prev?.avatar_url ?? null;
    if (previous !== avatarUrl && isUploadedImage(previous, 'avatar')) replacedPhoto = previous;
  }

  let updated: Record<string, any>[];
  try {
    [updated] = (await sql.transaction(queries)) as Record<string, any>[][];
  } catch (err: any) {
    if (err?.code === '23505') return res.status(409).json({ error: 'Username already taken' });
    throw err;
  }
  if (updated.length === 0) return res.status(404).json({ error: 'User not found' });

  if (replacedPhoto) {
    try { await del(replacedPhoto); }
    catch (err) { console.error('Could not delete the previous avatar from Blob:', err); }
  }

  const me = await loadMe(sql, clerkId);
  if (!me) return res.status(404).json({ error: 'User not found' });
  return res.status(200).json(me);
}

type UpdateMe = {
  username?: string;
  displayName?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  genreSlugs?: string[];
};

/** Validates a PATCH /api/users/me body and normalizes it (trimmed name, empty bio → null). */
function parseUpdateMe(body: Record<string, unknown>): UpdateMe | { error: string } {
  const { username, displayName, bio, avatarUrl, genreSlugs } = body;
  if ([username, displayName, bio, avatarUrl, genreSlugs].every((v) => v === undefined))
    return { error: 'No fields to update' };
  const out: UpdateMe = {};

  if (username !== undefined) {
    if (!isValidUsername(username)) return { error: 'Invalid username format' };
    out.username = username;
  }
  if (displayName !== undefined) {
    const name = typeof displayName === 'string' ? displayName.trim() : '';
    if (name.length < 1 || name.length > 40) return { error: 'displayName must be 1–40 characters' };
    out.displayName = name;
  }
  if (bio !== undefined) {
    if (bio !== null && typeof bio !== 'string') return { error: 'bio must be a string' };
    const text = bio?.trim() ?? '';
    if (text.length > 160) return { error: 'bio must be at most 160 characters' };
    out.bio = text === '' ? null : text;
  }
  if (avatarUrl !== undefined) {
    if (!isValidAvatarUrl(avatarUrl)) return { error: 'Invalid avatarUrl' };
    out.avatarUrl = avatarUrl;
  }
  if (genreSlugs !== undefined) {
    if (!Array.isArray(genreSlugs) || !genreSlugs.every((s) => typeof s === 'string'))
      return { error: 'genreSlugs must be a list of slugs' };
    if (new Set(genreSlugs).size !== genreSlugs.length) return { error: 'genreSlugs has repeated genres' };
    if (genreSlugs.length !== 0 && (genreSlugs.length < 4 || genreSlugs.length > 8))
      return { error: 'Choose no genres, or between 4 and 8' };
    out.genreSlugs = genreSlugs;
  }
  return out;
}

async function handleUsersId(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const targetId = req.query.id as string;
  const sql = neon(process.env.DATABASE_URL!);
  const callerRows = await sql`SELECT id, role FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'Authenticated user not found' });
  const caller = callerRows[0];
  if (caller.role !== 'admin') return res.status(403).json({ error: 'Forbidden: admin role required' });
  if (caller.id === targetId) return res.status(400).json({ error: 'An admin cannot delete their own account' });
  const deleted = await sql`DELETE FROM users WHERE id = ${targetId} RETURNING id`;
  if (deleted.length === 0) return res.status(404).json({ error: 'User not found' });
  return res.status(204).end();
}

async function handleUsersIdFollowers(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const sql = neon(process.env.DATABASE_URL!);
  const userId = req.query.id as string;
  const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
  const offset = parseInt(req.query.offset as string) || 0;
  const [items, countRows] = await Promise.all([
    sql`SELECT u.id, u.username, u.display_name, u.avatar_url FROM user_follows uf
        JOIN users u ON u.id = uf.follower_id WHERE uf.following_id = ${userId}
        ORDER BY uf.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
    sql`SELECT COUNT(*)::int AS total FROM user_follows WHERE following_id = ${userId}`,
  ]);
  return res.status(200).json({
    items: items.map((r) => ({ id: r.id, username: r.username, displayName: r.display_name, avatarUrl: r.avatar_url })),
    total: countRows[0].total, limit, offset,
  });
}

async function handleUsersIdFollowing(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const sql = neon(process.env.DATABASE_URL!);
  const userId = req.query.id as string;
  const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
  const offset = parseInt(req.query.offset as string) || 0;
  const [items, countRows] = await Promise.all([
    sql`SELECT u.id, u.username, u.display_name, u.avatar_url FROM user_follows uf
        JOIN users u ON u.id = uf.following_id WHERE uf.follower_id = ${userId}
        ORDER BY uf.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
    sql`SELECT COUNT(*)::int AS total FROM user_follows WHERE follower_id = ${userId}`,
  ]);
  return res.status(200).json({
    items: items.map((r) => ({ id: r.id, username: r.username, displayName: r.display_name, avatarUrl: r.avatar_url })),
    total: countRows[0].total, limit, offset,
  });
}

// ─── Books ─────────────────────────────────────────────────────────────────

/** ORDER BY clauses accepted by GET /api/books?sort=… (fixed text: never built from the request). */
const BOOK_SORTS: Record<string, string> = {
  title: 'b.title',
  rating: 'b.avg_rating DESC NULLS LAST, b.rating_count DESC, b.title',
  // Most reviewed first; books with as many reviews (none, while nobody has written any) come at random.
  popular: 'b.rating_count DESC, random()',
  recent: 'b.created_at DESC, b.title',
};

const BOOK_TYPES = ['book', 'comic', 'manga', 'graphic_novel'] as const;
const MAX_TEXT = 300;
const MAX_SYNOPSIS = 5000;
const MAX_GENRES = 5;

type NewBook = {
  title: string; author: string; type: string; isbn: string | null; synopsis: string | null;
  coverUrl: string | null; pageCount: number | null; publishedDate: string | null;
  publisher: string | null; language: string; genres: string[];
};

/** Checks a POST /api/books body; answers the book to insert or the reason it is refused. */
function parseNewBook(body: any): NewBook | string {
  const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() && v.trim().length <= max ? v.trim() : null);
  const optional = (v: unknown) => v === undefined || v === null || v === '';
  const title = str(body?.title, MAX_TEXT);
  const author = str(body?.author, MAX_TEXT);
  if (!title || !author) return 'title and author are required';
  const type = body.type ?? 'book';
  if (!(BOOK_TYPES as readonly string[]).includes(type)) return 'Invalid type';
  const isbn = optional(body.isbn) ? null : normalizeIsbn(body.isbn);
  if (!optional(body.isbn) && !isbn) return 'Invalid ISBN';
  const pageCount = optional(body.pageCount) ? null : body.pageCount;
  if (pageCount !== null && !(Number.isInteger(pageCount) && pageCount > 0 && pageCount < 100000)) return 'Invalid pageCount';
  let publishedDate: string | null = null;
  if (!optional(body.publishedDate)) {
    const value = typeof body.publishedDate === 'string' && /^\d{4}(-\d{2}-\d{2})?$/.test(body.publishedDate) ? dateOf(body.publishedDate) : null;
    if (!value || Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) return 'Invalid publishedDate';
    publishedDate = value;
  }
  const coverUrl = optional(body.coverUrl) ? null : body.coverUrl;
  if (coverUrl !== null && !(typeof coverUrl === 'string' && coverUrl.length <= 1000 && /^https:\/\/\S+$/.test(coverUrl))) return 'Invalid coverUrl';
  // Outside catalogues' covers are any https URL; of our own Blob images, only those uploaded as book covers.
  if (coverUrl !== null && isOwnBlobUrl(coverUrl) && !isUploadedImage(coverUrl, 'book-cover')) return 'Invalid coverUrl';
  const synopsis = optional(body.synopsis) ? null : str(body.synopsis, MAX_SYNOPSIS);
  if (!optional(body.synopsis) && !synopsis) return 'Invalid synopsis';
  const publisher = optional(body.publisher) ? null : str(body.publisher, MAX_TEXT);
  if (!optional(body.publisher) && !publisher) return 'Invalid publisher';
  const language = optional(body.language) ? 'es' : body.language;
  if (typeof language !== 'string' || !/^[a-z]{2}$/.test(language)) return 'Invalid language';
  const genres = body.genres ?? [];
  if (!Array.isArray(genres) || genres.length > MAX_GENRES || !genres.every((g) => typeof g === 'string' && g.length <= 50))
    return 'Invalid genres';
  return { title, author, type, isbn, synopsis, coverUrl, pageCount, publishedDate, publisher, language, genres };
}

/** POST /api/books: any signed-in user adds a book to the shared catalogue. */
async function createBook(req: VercelRequest, res: VercelResponse) {
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const book = parseNewBook(req.body);
  if (typeof book === 'string') return res.status(400).json({ error: book });
  const sql = neon(process.env.DATABASE_URL!);
  if (await rejectBanned(sql, res, { clerkId })) return;
  if (await overRateLimit(sql, clerkId, 'book-create')) return res.status(429).json({ error: 'Too many requests' });
  if (book.isbn) {
    const existing = await sql`SELECT id FROM books WHERE isbn = ${book.isbn} LIMIT 1`;
    if (existing.length) {
      // The app shows that book instead: the cover uploaded for this one is not used.
      await deleteUploadedImages([book.coverUrl], 'book-cover');
      return res.status(409).json({ error: 'Book already in catalogue', id: existing[0].id });
    }
  }
  // One statement, so the book never exists without its genres. Unknown genre slugs are skipped.
  let rows: Record<string, any>[];
  try {
    rows = await sql`
    WITH new_book AS (
      INSERT INTO books (title, author, type, isbn, synopsis, cover_url, page_count, published_date, publisher, language)
      VALUES (${book.title}, ${book.author}, ${book.type}, ${book.isbn}, ${book.synopsis}, ${book.coverUrl},
              ${book.pageCount}, ${book.publishedDate}, ${book.publisher}, ${book.language})
      RETURNING id
    ), linked AS (
      INSERT INTO book_genres (book_id, genre_id)
      SELECT nb.id, g.id FROM new_book nb JOIN genres g ON g.slug = ANY(${book.genres}::text[])
    )
    SELECT id FROM new_book
  `;
  } catch (err: any) {
    // Someone added the same ISBN between the check above and this insert: books_isbn_key rejects it.
    if (err?.code !== '23505' || !book.isbn) throw err;
    await deleteUploadedImages([book.coverUrl], 'book-cover');
    const existing = await sql`SELECT id FROM books WHERE isbn = ${book.isbn} LIMIT 1`;
    return res.status(409).json({ error: 'Book already in catalogue', id: existing[0]?.id });
  }
  return res.status(201).json({ id: rows[0].id });
}

/**
 * GET /api/books/similar?title=&author=: catalogue books that are this one (same title and author,
 * with or without ISBN), so the app asks before adding it twice. No Cache-Control: the catalogue changes.
 */
async function handleBooksSimilar(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try { await requireAuth(req); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const str = (v: unknown) => (typeof v === 'string' && v.trim() && v.trim().length <= MAX_TEXT ? v.trim() : null);
  const title = str(req.query.title);
  const author = str(req.query.author);
  if (!title || !author) return res.status(400).json({ error: 'title and author are required' });
  const sql = neon(process.env.DATABASE_URL!);
  return res.status(200).json({ items: await findSimilarBooks(sql, title, author) });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/books/:id/isbn { …book, isbn }: the person says the book they scanned is this catalogue book,
 * which had no ISBN (imported from a list). It gets the ISBN and the data it lacked; what it had is kept.
 */
async function handleBooksIdIsbn(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const id = req.query.id as string;
  const book = parseNewBook(req.body);
  if (typeof book === 'string') return res.status(400).json({ error: book });
  if (!book.isbn) return res.status(400).json({ error: 'isbn is required' });
  if (!UUID.test(id)) return res.status(404).json({ error: 'Book not found' });
  const sql = neon(process.env.DATABASE_URL!);
  if (await rejectBanned(sql, res, { clerkId })) return;
  if (await overRateLimit(sql, clerkId, 'book-create')) return res.status(429).json({ error: 'Too many requests' });
  const done = await giveIsbn(sql, id, {
    isbn: book.isbn, synopsis: book.synopsis, coverUrl: book.coverUrl, pageCount: book.pageCount,
    publishedDate: book.publishedDate, publisher: book.publisher,
  });
  if (done.result === 'done') return res.status(200).json({ id });
  if (done.result === 'missing') return res.status(404).json({ error: 'Book not found' });
  if (done.result === 'has-isbn') return res.status(409).json({ error: 'Book already has an ISBN' });
  return res.status(409).json({ error: 'Book already in catalogue', id: done.otherId });
}

/** GET /api/books/isbn/:isbn: the catalogue book with that ISBN, or what public catalogues know about it. */
async function handleBooksIsbn(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const isbn = normalizeIsbn(req.query.isbn);
  if (!isbn) return res.status(400).json({ error: 'Invalid ISBN' });
  const sql = neon(process.env.DATABASE_URL!);
  // The catalogue book and, if there is none, a fresh answer of the outside catalogues, in one round trip.
  // What they knew is kept 30 days; that they did not know it, one day.
  const [{ book, cached }] = await sql`
    SELECT
      (SELECT json_build_object('id', id, 'title', title, 'author', author)
         FROM books WHERE isbn = ${isbn} LIMIT 1) AS book,
      (SELECT json_build_object('result', result) FROM isbn_lookups
         WHERE isbn = ${isbn}
           AND fetched_at > now() - CASE WHEN result IS NULL THEN interval '1 day' ELSE interval '30 days' END) AS cached
  `;
  if (book) return res.status(200).json({ isbn, book, found: null });
  if (cached) return res.status(200).json({ isbn, book: null, found: cached.result });
  if (await overRateLimit(sql, clerkId, 'isbn-lookup')) return res.status(429).json({ error: 'Too many requests' });
  const { found, certain } = await lookupIsbn(isbn);
  if (certain) {
    await sql`
      INSERT INTO isbn_lookups (isbn, result, fetched_at) VALUES (${isbn}, ${found ? JSON.stringify(found) : null}::jsonb, now())
      ON CONFLICT (isbn) DO UPDATE SET result = EXCLUDED.result, fetched_at = EXCLUDED.fetched_at
    `;
  }
  return res.status(200).json({ isbn, book: null, found });
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_REVIEW = 5000;

/** A real day as 'YYYY-MM-DD', or null; undefined when the value is not valid. */
function dayOrNull(v: unknown): string | null | undefined {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v !== 'string' || !DAY.test(v)) return undefined;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) ? v : undefined;
}

/**
 * PUT /api/reading/:bookId: saves a reading log in one transaction. The book goes into the user's
 * library (finished with an end date, reading without one) with its dates, and with a rating the
 * user's review of the book is created or updated. Without a rating the review is left as it was.
 */
async function handleReading(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const bookId = req.query.bookId as string;
  const b = req.body ?? {};
  const startDate = dayOrNull(b.startDate);
  const endDate = dayOrNull(b.endDate);
  if (startDate === undefined || endDate === undefined) return res.status(400).json({ error: 'Invalid date' });
  if (startDate && endDate && endDate < startDate) return res.status(400).json({ error: 'endDate is before startDate' });
  const rating = b.rating ?? null;
  if (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5))
    return res.status(400).json({ error: 'rating must be an integer from 1 to 5' });
  if (b.body !== undefined && b.body !== null && typeof b.body !== 'string')
    return res.status(400).json({ error: 'body must be text' });
  const body = typeof b.body === 'string' && b.body.trim() ? b.body.trim() : null;
  if (body && body.length > MAX_REVIEW) return res.status(400).json({ error: 'body is too long' });
  if (!/^[0-9a-f-]{36}$/i.test(bookId)) return res.status(404).json({ error: 'Book not found' });

  const sql = neon(process.env.DATABASE_URL!);
  const userRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (userRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = userRows[0].id;
  const status = endDate ? 'finished' : 'reading';
  const queries = [
    sql`
      INSERT INTO user_books (user_id, book_id, status, start_date, end_date)
      VALUES (${userId}, ${bookId}, ${status}, ${startDate}, ${endDate})
      ON CONFLICT (user_id, book_id) DO UPDATE
        SET status = EXCLUDED.status, start_date = EXCLUDED.start_date, end_date = EXCLUDED.end_date
      RETURNING id
    `,
  ];
  if (rating !== null) {
    queries.push(sql`
      INSERT INTO reviews (user_id, book_id, rating, body, start_date, end_date)
      VALUES (${userId}, ${bookId}, ${rating}, ${body}, ${startDate}, ${endDate})
      ON CONFLICT (user_id, book_id) DO UPDATE
        SET rating = EXCLUDED.rating, body = EXCLUDED.body,
            start_date = EXCLUDED.start_date, end_date = EXCLUDED.end_date
      RETURNING id
    `);
  }
  try {
    const [entry, review] = (await sql.transaction(queries)) as Record<string, any>[][];
    return res.status(200).json({ entryId: entry[0].id, reviewId: review?.[0]?.id ?? null });
  } catch (err: any) {
    if (err?.code === '23503') return res.status(404).json({ error: 'Book not found' });
    throw err;
  }
}

async function handleBooks(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'POST') return createBook(req, res);
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const q          = typeof req.query.q      === 'string' ? req.query.q.trim()      : null;
  const genre      = typeof req.query.genre  === 'string' ? req.query.genre.trim()  : null;
  const typeFilter = typeof req.query.type   === 'string' ? req.query.type.trim()   : null;
  const limit      = Math.min(parseInt(req.query.limit  as string) || 20, 50);
  const offset     = parseInt(req.query.offset as string) || 0;
  const qPattern   = q ? `%${q}%` : null;
  const sortKey    = typeof req.query.sort === 'string' ? req.query.sort : 'title';
  if (!Object.hasOwn(BOOK_SORTS, sortKey)) return res.status(400).json({ error: 'Unknown sort' });
  // With a seed, the random order of `popular` is the same on every page, so «Más» adds new books.
  let order = BOOK_SORTS[sortKey];
  if (req.query.seed !== undefined) {
    const seed = typeof req.query.seed === 'string' && /^\d{1,10}$/.test(req.query.seed) ? Number(req.query.seed) : 0;
    if (seed < 1 || seed > 2147483647) return res.status(400).json({ error: 'Invalid seed' });
    if (sortKey === 'popular') order = `b.rating_count DESC, md5(b.id::text || '${seed}'), b.id`;
  }
  const sql = neon(process.env.DATABASE_URL!);
  const orderBy = sql.unsafe(order);
  const items = await sql`
      SELECT b.id, b.title, b.author, b.type, b.cover_url, b.avg_rating, b.rating_count,
        COUNT(*) OVER ()::int AS total,
        COALESCE(json_agg(json_build_object('slug', g.slug, 'name', g.name)) FILTER (WHERE g.id IS NOT NULL), '[]') AS genres
      FROM books b LEFT JOIN book_genres bg ON bg.book_id = b.id LEFT JOIN genres g ON g.id = bg.genre_id
      WHERE (${qPattern}::text IS NULL OR b.title ILIKE ${qPattern} OR b.author ILIKE ${qPattern})
        AND (${genre}::text IS NULL OR EXISTS (
          SELECT 1 FROM book_genres bg2 JOIN genres g2 ON g2.id = bg2.genre_id
          WHERE bg2.book_id = b.id AND g2.slug = ${genre}))
        AND (${typeFilter}::text IS NULL OR b.type::text = ${typeFilter})
      GROUP BY b.id ORDER BY ${orderBy} LIMIT ${limit} OFFSET ${offset}
    `;
  // COUNT(*) OVER () counts every match before LIMIT. A page past the end has no row to read it
  // from, so only then is it counted apart.
  const total: number = items.length
    ? items[0].total
    : offset === 0
      ? 0
      : (await sql`
          SELECT COUNT(*)::int AS total FROM books b
          WHERE (${qPattern}::text IS NULL OR b.title ILIKE ${qPattern} OR b.author ILIKE ${qPattern})
            AND (${genre}::text IS NULL OR EXISTS (
              SELECT 1 FROM book_genres bg2 JOIN genres g2 ON g2.id = bg2.genre_id
              WHERE bg2.book_id = b.id AND g2.slug = ${genre}))
            AND (${typeFilter}::text IS NULL OR b.type::text = ${typeFilter})
        `)[0].total;
  res.setHeader('Cache-Control', CACHE_CATALOGUE);
  return res.status(200).json({
    items: items.map((r) => ({
      id: r.id, title: r.title, author: r.author, type: r.type,
      coverUrl: r.cover_url, avgRating: r.avg_rating, ratingCount: r.rating_count, genres: r.genres,
    })),
    total, limit, offset,
  });
}

async function handleBooksId(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const detail = await bookDetail(neon(process.env.DATABASE_URL!), req.query.id as string);
  if (!detail) return res.status(404).json({ error: 'Book not found' });
  return res.status(200).json(detail);
}

/** A catalogue book as GET /api/books/:id answers it, or null when it does not exist. */
async function bookDetail(sql: NeonQueryFunction<false, false>, id: string) {
  const rows = await sql`
    SELECT b.id, b.title, b.author, b.type, b.isbn, b.synopsis, b.cover_url, b.page_count,
           b.published_date, b.publisher, b.language, b.avg_rating, b.rating_count, b.created_at,
      COALESCE(json_agg(json_build_object('slug', g.slug, 'name', g.name)) FILTER (WHERE g.id IS NOT NULL), '[]') AS genres
    FROM books b LEFT JOIN book_genres bg ON bg.book_id = b.id LEFT JOIN genres g ON g.id = bg.genre_id
    WHERE b.id = ${id} GROUP BY b.id
  `;
  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    id: r.id, title: r.title, author: r.author, type: r.type, isbn: r.isbn,
    synopsis: r.synopsis, coverUrl: r.cover_url, pageCount: r.page_count,
    publishedDate: r.published_date, publisher: r.publisher, language: r.language,
    avgRating: r.avg_rating, ratingCount: r.rating_count, createdAt: r.created_at, genres: r.genres,
  };
}

// ─── User books ────────────────────────────────────────────────────────────

async function handleUserBooks(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const sql = neon(process.env.DATABASE_URL!);
  if (req.method === 'GET') {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : null;
    const bookId = typeof req.query.bookId === 'string' ? req.query.bookId.trim() : null;
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;
    const rows = await sql`
      SELECT ub.id, ub.status, ub.current_page, ub.start_date, ub.end_date, ub.is_favorite,
             ub.created_at, ub.updated_at,
             b.id AS book_id, b.title AS book_title, b.author AS book_author,
             b.type AS book_type, b.cover_url AS book_cover_url,
             r.id AS review_id, r.rating AS review_rating, r.body AS review_body,
             ARRAY(SELECT g.slug FROM book_genres bg JOIN genres g ON g.id = bg.genre_id
                   WHERE bg.book_id = b.id ORDER BY g.slug) AS book_genres
      FROM user_books ub JOIN users u ON u.id = ub.user_id JOIN books b ON b.id = ub.book_id
      LEFT JOIN reviews r ON r.user_id = ub.user_id AND r.book_id = ub.book_id
      WHERE u.clerk_id = ${clerkId} AND (${status}::text IS NULL OR ub.status::text = ${status})
        AND (${bookId}::uuid IS NULL OR ub.book_id = ${bookId})
      ORDER BY ub.updated_at DESC LIMIT ${limit} OFFSET ${offset}
    `;
    return res.status(200).json(rows.map((r) => ({
      id: r.id, status: r.status, currentPage: r.current_page, startDate: r.start_date,
      endDate: r.end_date, isFavorite: r.is_favorite, createdAt: r.created_at, updatedAt: r.updated_at,
      book: { id: r.book_id, title: r.book_title, author: r.book_author, type: r.book_type, coverUrl: r.book_cover_url,
              genres: r.book_genres ?? [] },
      review: r.review_id ? { id: r.review_id, rating: r.review_rating, body: r.review_body } : null,
    })));
  }
  const { bookId, status = 'want' } = req.body ?? {};
  if (!bookId) return res.status(400).json({ error: 'bookId is required' });
  const userRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (userRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = userRows[0].id;
  try {
    const inserted = await sql`
      INSERT INTO user_books (user_id, book_id, status) VALUES (${userId}, ${bookId}, ${status})
      RETURNING id, user_id, book_id, status, current_page, start_date, end_date, is_favorite, created_at, updated_at
    `;
    const r = inserted[0];
    return res.status(201).json({
      id: r.id, userId: r.user_id, bookId: r.book_id, status: r.status, currentPage: r.current_page,
      startDate: r.start_date, endDate: r.end_date, isFavorite: r.is_favorite,
      createdAt: r.created_at, updatedAt: r.updated_at,
    });
  } catch (err: any) {
    if (err?.code === '23505') return res.status(409).json({ error: 'Book already in library' });
    console.error('Error adding user book:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

async function handleUserBooksId(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'PATCH' && req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const id = req.query.id as string;
  const sql = neon(process.env.DATABASE_URL!);
  const ownerRows = await sql`
    SELECT ub.id FROM user_books ub JOIN users u ON u.id = ub.user_id
    WHERE ub.id = ${id} AND u.clerk_id = ${clerkId}
  `;
  if (ownerRows.length === 0) {
    const existsRows = await sql`SELECT id FROM user_books WHERE id = ${id}`;
    return existsRows.length === 0 ? res.status(404).json({ error: 'Entry not found' }) : res.status(403).json({ error: 'Forbidden' });
  }
  if (req.method === 'DELETE') {
    await sql`DELETE FROM user_books WHERE id = ${id}`;
    return res.status(204).end();
  }
  const { status, currentPage, startDate, endDate, isFavorite } = req.body ?? {};
  if (status === undefined && currentPage === undefined && startDate === undefined && endDate === undefined && isFavorite === undefined)
    return res.status(400).json({ error: 'No fields to update' });
  const rows = await sql`
    UPDATE user_books SET
      status       = ${status      !== undefined ? status      : sql.unsafe('status')},
      current_page = ${currentPage !== undefined ? currentPage : sql.unsafe('current_page')},
      start_date   = ${startDate   !== undefined ? startDate   : sql.unsafe('start_date')},
      end_date     = ${endDate     !== undefined ? endDate     : sql.unsafe('end_date')},
      is_favorite  = ${isFavorite  !== undefined ? isFavorite  : sql.unsafe('is_favorite')}
    WHERE id = ${id}
    RETURNING id, user_id, book_id, status, current_page, start_date, end_date, is_favorite, created_at, updated_at
  `;
  const r = rows[0];
  return res.status(200).json({
    id: r.id, userId: r.user_id, bookId: r.book_id, status: r.status, currentPage: r.current_page,
    startDate: r.start_date, endDate: r.end_date, isFavorite: r.is_favorite,
    createdAt: r.created_at, updatedAt: r.updated_at,
  });
}

// ─── Reviews ───────────────────────────────────────────────────────────────

async function handleReviews(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const sql = neon(process.env.DATABASE_URL!);
  if (req.method === 'GET') {
    const bookId = typeof req.query.bookId === 'string' ? req.query.bookId.trim() : null;
    if (!bookId) return res.status(400).json({ error: 'bookId is required' });
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;
    // withText=true keeps only the reviews with a written opinion, not just a star rating.
    const textFilter = sql.unsafe(req.query.withText === 'true' ? "AND btrim(r.body) <> ''" : '');
    // mine=true keeps only the signed-in user's review, so it needs a session.
    let mine: string | null = null;
    if (req.query.mine === 'true') {
      try { ({ clerkId: mine } = await requireAuth(req)); }
      catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
    }
    const [items, countRows] = await Promise.all([
      sql`
        SELECT r.id, r.rating, r.body, r.start_date, r.end_date, r.created_at,
               u.id AS user_id, u.username AS user_username, u.display_name AS user_display_name, u.avatar_url AS user_avatar_url
        FROM reviews r JOIN users u ON u.id = r.user_id
        WHERE r.book_id = ${bookId} ${textFilter} AND (${mine}::text IS NULL OR u.clerk_id = ${mine})
        ORDER BY r.created_at DESC LIMIT ${limit} OFFSET ${offset}
      `,
      sql`
        SELECT COUNT(*)::int AS total FROM reviews r JOIN users u ON u.id = r.user_id
        WHERE r.book_id = ${bookId} ${textFilter} AND (${mine}::text IS NULL OR u.clerk_id = ${mine})
      `,
    ]);
    return res.status(200).json({
      items: items.map((r) => ({
        id: r.id, rating: r.rating, body: r.body, startDate: r.start_date, endDate: r.end_date, createdAt: r.created_at,
        user: { id: r.user_id, username: r.user_username, displayName: r.user_display_name, avatarUrl: r.user_avatar_url },
      })),
      total: countRows[0].total, limit, offset,
    });
  }
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const { bookId, rating, body, startDate, endDate } = req.body ?? {};
  if (!bookId) return res.status(400).json({ error: 'bookId is required' });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return res.status(400).json({ error: 'rating must be an integer between 1 and 5' });
  const userRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (userRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = userRows[0].id;
  const inLibrary = await sql`SELECT id FROM user_books WHERE user_id = ${userId} AND book_id = ${bookId}`;
  if (inLibrary.length === 0) return res.status(422).json({ error: 'Book not in user library' });
  try {
    const inserted = await sql`
      INSERT INTO reviews (user_id, book_id, rating, body, start_date, end_date)
      VALUES (${userId}, ${bookId}, ${rating}, ${body ?? null}, ${startDate ?? null}, ${endDate ?? null})
      RETURNING id, user_id, book_id, rating, body, start_date, end_date, created_at
    `;
    const r = inserted[0];
    return res.status(201).json({
      id: r.id, userId: r.user_id, bookId: r.book_id, rating: r.rating, body: r.body,
      startDate: r.start_date, endDate: r.end_date, createdAt: r.created_at,
    });
  } catch (err: any) {
    if (err?.code === '23505') return res.status(409).json({ error: 'Review already exists for this book' });
    console.error('Error creating review:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

async function handleReviewsId(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'PATCH' && req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const id = req.query.id as string;
  const sql = neon(process.env.DATABASE_URL!);
  const ownerRows = await sql`
    SELECT r.id FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.id = ${id} AND u.clerk_id = ${clerkId}
  `;
  if (ownerRows.length === 0) {
    const existsRows = await sql`SELECT id FROM reviews WHERE id = ${id}`;
    return existsRows.length === 0 ? res.status(404).json({ error: 'Review not found' }) : res.status(403).json({ error: 'Forbidden' });
  }
  if (req.method === 'DELETE') {
    await sql`DELETE FROM reviews WHERE id = ${id}`;
    return res.status(204).end();
  }
  const { rating, body, startDate, endDate } = req.body ?? {};
  if (rating === undefined && body === undefined && startDate === undefined && endDate === undefined)
    return res.status(400).json({ error: 'No fields to update' });
  if (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5))
    return res.status(400).json({ error: 'rating must be an integer between 1 and 5' });
  const rows = await sql`
    UPDATE reviews SET
      rating     = ${rating    !== undefined ? rating    : sql.unsafe('rating')},
      body       = ${body      !== undefined ? body      : sql.unsafe('body')},
      start_date = ${startDate !== undefined ? startDate : sql.unsafe('start_date')},
      end_date   = ${endDate   !== undefined ? endDate   : sql.unsafe('end_date')}
    WHERE id = ${id}
    RETURNING id, user_id, book_id, rating, body, start_date, end_date, created_at, updated_at
  `;
  const r = rows[0];
  return res.status(200).json({
    id: r.id, userId: r.user_id, bookId: r.book_id, rating: r.rating, body: r.body,
    startDate: r.start_date, endDate: r.end_date, createdAt: r.created_at, updatedAt: r.updated_at,
  });
}

// ─── Diary ─────────────────────────────────────────────────────────────────

async function handleDiary(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const sql = neon(process.env.DATABASE_URL!);
  const userRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (userRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = userRows[0].id;
  if (req.method === 'GET') {
    const bookId = typeof req.query.bookId === 'string' ? req.query.bookId.trim() : null;
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;
    const [items, countRows] = await Promise.all([
      sql`SELECT id, book_id, entry_date, notes, quote, emotions, created_at FROM diary_entries
          WHERE user_id = ${userId} AND (${bookId}::text IS NULL OR book_id = ${bookId}::uuid)
          ORDER BY entry_date DESC LIMIT ${limit} OFFSET ${offset}`,
      sql`SELECT COUNT(*)::int AS total FROM diary_entries
          WHERE user_id = ${userId} AND (${bookId}::text IS NULL OR book_id = ${bookId}::uuid)`,
    ]);
    return res.status(200).json({
      items: items.map((r) => ({
        id: r.id, bookId: r.book_id, entryDate: r.entry_date, notes: r.notes,
        quote: r.quote, emotions: r.emotions, createdAt: r.created_at,
      })),
      total: countRows[0].total, limit, offset,
    });
  }
  const { bookId, entryDate, notes, quote, emotions } = req.body ?? {};
  if (!bookId) return res.status(400).json({ error: 'bookId is required' });
  const emotionsArr: string[] = Array.isArray(emotions) ? emotions : [];
  const invalid = validateEmotions(emotionsArr);
  if (invalid.length > 0) return res.status(400).json({ error: 'Invalid emotions', invalid });
  const inserted = await sql`
    INSERT INTO diary_entries (user_id, book_id, entry_date, notes, quote, emotions)
    VALUES (${userId}, ${bookId}, ${entryDate ?? sql.unsafe('CURRENT_DATE')}, ${notes ?? null}, ${quote ?? null}, ${emotionsArr})
    RETURNING id, user_id, book_id, entry_date, notes, quote, emotions, created_at
  `;
  const r = inserted[0];
  return res.status(201).json({
    id: r.id, userId: r.user_id, bookId: r.book_id, entryDate: r.entry_date,
    notes: r.notes, quote: r.quote, emotions: r.emotions, createdAt: r.created_at,
  });
}

/**
 * GET /api/diary/summary?month=YYYY-MM — the signed-in user's reading diary for one month:
 * books finished, their pages and the days spent reading, each for the month and as a running
 * total up to its last day, plus the user's reviews dated in the month.
 */
async function handleDiarySummary(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const month = typeof req.query.month === 'string' ? req.query.month : '';
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({ error: 'month must be YYYY-MM' });
  const start = `${month}-01`;
  // The app sends its own day, so "today" follows the reader's time zone, not the database's (UTC).
  const todayParam = req.query.today;
  if (todayParam !== undefined && (typeof todayParam !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(todayParam)))
    return res.status(400).json({ error: 'today must be YYYY-MM-DD' });
  const today = typeof todayParam === 'string' ? todayParam : null;

  const sql = neon(process.env.DATABASE_URL!);
  const userRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (userRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = userRows[0].id;

  const [statsRows, reviewRows] = await Promise.all([
    sql`
      WITH bounds AS (
        SELECT ${start}::date AS first_day,
               (${start}::date + interval '1 month - 1 day')::date AS last_day,
               COALESCE(${today}::date, CURRENT_DATE) AS today
      ),
      finished AS (
        SELECT ub.end_date, COALESCE(b.page_count, 0) AS pages
        FROM user_books ub JOIN books b ON b.id = ub.book_id
        WHERE ub.user_id = ${userId} AND ub.status = 'finished' AND ub.end_date IS NOT NULL
      ),
      reading_days AS (
        SELECT DISTINCT d::date AS d
        FROM bounds, user_books ub,
             generate_series(ub.start_date,
                             CASE WHEN ub.status = 'finished' THEN ub.end_date ELSE bounds.today END,
                             interval '1 day') AS d
        WHERE ub.user_id = ${userId} AND ub.start_date IS NOT NULL
          AND ((ub.status = 'finished' AND ub.end_date IS NOT NULL) OR ub.status = 'reading')
      )
      SELECT
        (SELECT COUNT(*) FROM finished, bounds WHERE end_date BETWEEN first_day AND last_day)::int AS books_month,
        (SELECT COUNT(*) FROM finished, bounds WHERE end_date <= last_day)::int AS books_total,
        (SELECT COALESCE(SUM(pages), 0) FROM finished, bounds WHERE end_date BETWEEN first_day AND last_day)::int AS pages_month,
        (SELECT COALESCE(SUM(pages), 0) FROM finished, bounds WHERE end_date <= last_day)::int AS pages_total,
        (SELECT COUNT(*) FROM reading_days, bounds
          WHERE d BETWEEN first_day AND LEAST(last_day, today))::int AS days_month,
        (SELECT COUNT(*) FROM reading_days, bounds WHERE d <= LEAST(last_day, today))::int AS days_total
    `,
    sql`
      SELECT x.*, to_char(review_day, 'YYYY-MM-DD') AS day FROM (
        SELECT r.id, r.rating, r.body, r.updated_at,
               COALESCE(ub.end_date, r.updated_at::date) AS review_day,
               b.id AS book_id, b.title, b.author, b.cover_url
        FROM reviews r JOIN books b ON b.id = r.book_id
        LEFT JOIN user_books ub ON ub.user_id = r.user_id AND ub.book_id = r.book_id
        WHERE r.user_id = ${userId}
      ) x
      WHERE review_day BETWEEN ${start}::date AND (${start}::date + interval '1 month - 1 day')::date
      ORDER BY review_day DESC, updated_at DESC
    `,
  ]);

  const s = statsRows[0] ?? {};
  const n = (v: unknown) => Number(v ?? 0) || 0;
  return res.status(200).json({
    month,
    books: { month: n(s.books_month), total: n(s.books_total) },
    pages: { month: n(s.pages_month), total: n(s.pages_total) },
    days: { month: n(s.days_month), total: n(s.days_total) },
    reviews: reviewRows.map((r) => ({
      id: r.id, rating: r.rating, body: r.body, date: r.day,
      book: { id: r.book_id, title: r.title, author: r.author, coverUrl: r.cover_url },
    })),
  });
}

async function handleDiaryId(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'PATCH' && req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const id = req.query.id as string;
  const sql = neon(process.env.DATABASE_URL!);
  const ownerRows = await sql`
    SELECT de.id FROM diary_entries de JOIN users u ON u.id = de.user_id WHERE de.id = ${id} AND u.clerk_id = ${clerkId}
  `;
  if (ownerRows.length === 0) {
    const existsRows = await sql`SELECT id FROM diary_entries WHERE id = ${id}`;
    return existsRows.length === 0 ? res.status(404).json({ error: 'Entry not found' }) : res.status(403).json({ error: 'Forbidden' });
  }
  if (req.method === 'DELETE') {
    await sql`DELETE FROM diary_entries WHERE id = ${id}`;
    return res.status(204).end();
  }
  const { entryDate, notes, quote, emotions } = req.body ?? {};
  if (entryDate === undefined && notes === undefined && quote === undefined && emotions === undefined)
    return res.status(400).json({ error: 'No fields to update' });
  if (emotions !== undefined) {
    const emotionsArr: string[] = Array.isArray(emotions) ? emotions : [];
    const invalid = validateEmotions(emotionsArr);
    if (invalid.length > 0) return res.status(400).json({ error: 'Invalid emotions', invalid });
  }
  const emotionsVal = emotions !== undefined ? (emotions as string[]) : sql.unsafe('emotions');
  const rows = await sql`
    UPDATE diary_entries SET
      entry_date = ${entryDate !== undefined ? entryDate : sql.unsafe('entry_date')},
      notes      = ${notes     !== undefined ? notes     : sql.unsafe('notes')},
      quote      = ${quote     !== undefined ? quote     : sql.unsafe('quote')},
      emotions   = ${emotionsVal}
    WHERE id = ${id}
    RETURNING id, user_id, book_id, entry_date, notes, quote, emotions, created_at, updated_at
  `;
  const r = rows[0];
  return res.status(200).json({
    id: r.id, userId: r.user_id, bookId: r.book_id, entryDate: r.entry_date,
    notes: r.notes, quote: r.quote, emotions: r.emotions, createdAt: r.created_at, updatedAt: r.updated_at,
  });
}

// ─── Challenges ────────────────────────────────────────────────────────────

async function handleChallenges(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const sql = neon(process.env.DATABASE_URL!);
  if (req.method === 'GET') {
    const typeFilter = typeof req.query.type === 'string' ? req.query.type.trim() : null;
    const limit      = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset     = parseInt(req.query.offset as string) || 0;
    const [items, countRows] = await Promise.all([
      sql`SELECT id, title, description, type, target_value, duration_days, is_system, narra_tier, narra_quantity, created_at
          FROM challenges WHERE (${typeFilter}::text IS NULL OR type::text = ${typeFilter})
          ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`,
      sql`SELECT COUNT(*)::int AS total FROM challenges WHERE (${typeFilter}::text IS NULL OR type::text = ${typeFilter})`,
    ]);
    return res.status(200).json({
      items: items.map((r) => ({
        id: r.id, title: r.title, description: r.description, type: r.type,
        targetValue: r.target_value, durationDays: r.duration_days, isSystem: r.is_system,
        narraTier: r.narra_tier, narraQuantity: r.narra_quantity, createdAt: r.created_at,
      })),
      total: countRows[0].total, limit, offset,
    });
  }
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const callerRows = await sql`SELECT id, role FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  if (callerRows[0].role !== 'admin') return res.status(403).json({ error: 'Forbidden: admin role required' });
  const userId = callerRows[0].id;
  const { title, description, type, targetValue, durationDays, narraTier, narraQuantity } = req.body ?? {};
  if (!title) return res.status(400).json({ error: 'title is required' });
  if (!CHALLENGE_TYPES.includes(type)) return res.status(400).json({ error: `type must be one of: ${CHALLENGE_TYPES.join(', ')}` });
  if (!Number.isInteger(targetValue) || targetValue < 1) return res.status(400).json({ error: 'targetValue must be a positive integer' });
  const tier     = NARRA_TIERS.includes(narraTier) ? narraTier : 'bronce';
  const quantity = Number.isInteger(narraQuantity) && narraQuantity > 0 ? narraQuantity : 1;
  const inserted = await sql`
    INSERT INTO challenges (title, description, type, target_value, duration_days, is_system, created_by, narra_tier, narra_quantity)
    VALUES (${title}, ${description ?? null}, ${type}, ${targetValue}, ${durationDays ?? null}, false, ${userId}, ${tier}, ${quantity})
    RETURNING id, title, description, type, target_value, duration_days, is_system, narra_tier, narra_quantity, created_at
  `;
  const r = inserted[0];
  return res.status(201).json({
    id: r.id, title: r.title, description: r.description, type: r.type,
    targetValue: r.target_value, durationDays: r.duration_days, isSystem: r.is_system,
    narraTier: r.narra_tier, narraQuantity: r.narra_quantity, createdAt: r.created_at,
  });
}

async function handleChallengesId(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'PATCH' && req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const sql = neon(process.env.DATABASE_URL!);
  const callerRows = await sql`SELECT role FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  if (callerRows[0].role !== 'admin') return res.status(403).json({ error: 'Forbidden: admin role required' });
  const id = req.query.id as string;
  const existsRows = await sql`SELECT id FROM challenges WHERE id = ${id}`;
  if (existsRows.length === 0) return res.status(404).json({ error: 'Challenge not found' });
  if (req.method === 'DELETE') {
    await sql`DELETE FROM challenges WHERE id = ${id}`;
    return res.status(204).end();
  }
  const { title, description, type, targetValue, durationDays, narraTier, narraQuantity } = req.body ?? {};
  if (type !== undefined) return res.status(400).json({ error: 'type cannot be changed after creation' });
  if (title === undefined && description === undefined && targetValue === undefined &&
      durationDays === undefined && narraTier === undefined && narraQuantity === undefined)
    return res.status(400).json({ error: 'No fields to update' });
  if (targetValue !== undefined && (!Number.isInteger(targetValue) || targetValue < 1))
    return res.status(400).json({ error: 'targetValue must be a positive integer' });
  if (narraTier !== undefined && !NARRA_TIERS.includes(narraTier))
    return res.status(400).json({ error: `narraTier must be one of: ${NARRA_TIERS.join(', ')}` });
  const rows = await sql`
    UPDATE challenges SET
      title          = ${title         !== undefined ? title         : sql.unsafe('title')},
      description    = ${description   !== undefined ? description   : sql.unsafe('description')},
      target_value   = ${targetValue   !== undefined ? targetValue   : sql.unsafe('target_value')},
      duration_days  = ${durationDays  !== undefined ? durationDays  : sql.unsafe('duration_days')},
      narra_tier     = ${narraTier     !== undefined ? narraTier     : sql.unsafe('narra_tier')},
      narra_quantity = ${narraQuantity !== undefined ? narraQuantity : sql.unsafe('narra_quantity')}
    WHERE id = ${id}
    RETURNING id, title, description, type, target_value, duration_days, is_system, narra_tier, narra_quantity, created_at
  `;
  const r = rows[0];
  return res.status(200).json({
    id: r.id, title: r.title, description: r.description, type: r.type,
    targetValue: r.target_value, durationDays: r.duration_days, isSystem: r.is_system,
    narraTier: r.narra_tier, narraQuantity: r.narra_quantity, createdAt: r.created_at,
  });
}

// ─── User challenges ───────────────────────────────────────────────────────

async function handleUserChallenges(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const sql = neon(process.env.DATABASE_URL!);
  const userRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (userRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = userRows[0].id;
  if (req.method === 'GET') {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : null;
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;
    const [items, countRows] = await Promise.all([
      sql`SELECT uc.id, uc.status, uc.progress, uc.started_at, uc.completed_at,
                 c.id AS challenge_id, c.title AS challenge_title, c.type AS challenge_type,
                 c.target_value AS challenge_target_value, c.narra_tier AS challenge_narra_tier,
                 c.narra_quantity AS challenge_narra_quantity
          FROM user_challenges uc JOIN challenges c ON c.id = uc.challenge_id
          WHERE uc.user_id = ${userId} AND (${status}::text IS NULL OR uc.status::text = ${status})
          ORDER BY uc.started_at DESC LIMIT ${limit} OFFSET ${offset}`,
      sql`SELECT COUNT(*)::int AS total FROM user_challenges
          WHERE user_id = ${userId} AND (${status}::text IS NULL OR status::text = ${status})`,
    ]);
    return res.status(200).json({
      items: items.map((r) => ({
        id: r.id, status: r.status, progress: r.progress, startedAt: r.started_at, completedAt: r.completed_at,
        challenge: { id: r.challenge_id, title: r.challenge_title, type: r.challenge_type,
          targetValue: r.challenge_target_value, narraTier: r.challenge_narra_tier, narraQuantity: r.challenge_narra_quantity },
      })),
      total: countRows[0].total, limit, offset,
    });
  }
  const { challengeId } = req.body ?? {};
  if (!challengeId) return res.status(400).json({ error: 'challengeId is required' });
  const challengeExists = await sql`SELECT id FROM challenges WHERE id = ${challengeId}`;
  if (challengeExists.length === 0) return res.status(404).json({ error: 'Challenge not found' });
  try {
    const inserted = await sql`
      INSERT INTO user_challenges (user_id, challenge_id, status, progress) VALUES (${userId}, ${challengeId}, 'active', 0)
      RETURNING id, user_id, challenge_id, status, progress, started_at, completed_at
    `;
    const r = inserted[0];
    return res.status(201).json({
      id: r.id, userId: r.user_id, challengeId: r.challenge_id, status: r.status,
      progress: r.progress, startedAt: r.started_at, completedAt: r.completed_at,
    });
  } catch (err: any) {
    if (err?.code === '23505') return res.status(409).json({ error: 'Already participating in this challenge' });
    console.error('Error joining challenge:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

async function handleUserChallengesId(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'PATCH') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const id = req.query.id as string;
  const sql = neon(process.env.DATABASE_URL!);
  const ownerRows = await sql`
    SELECT uc.id, uc.status, uc.progress, c.target_value
    FROM user_challenges uc JOIN users u ON u.id = uc.user_id JOIN challenges c ON c.id = uc.challenge_id
    WHERE uc.id = ${id} AND u.clerk_id = ${clerkId}
  `;
  if (ownerRows.length === 0) {
    const existsRows = await sql`SELECT id FROM user_challenges WHERE id = ${id}`;
    return existsRows.length === 0 ? res.status(404).json({ error: 'Entry not found' }) : res.status(403).json({ error: 'Forbidden' });
  }
  const current = ownerRows[0];
  if (current.status === 'completed' || current.status === 'abandoned')
    return res.status(400).json({ error: `Cannot modify a ${current.status} challenge` });
  const { progress, status } = req.body ?? {};
  if (progress === undefined && status === undefined) return res.status(400).json({ error: 'No fields to update' });
  if (status === 'abandoned') {
    const rows = await sql`
      UPDATE user_challenges SET status = 'abandoned' WHERE id = ${id}
      RETURNING id, user_id, challenge_id, status, progress, started_at, completed_at
    `;
    const r = rows[0];
    return res.status(200).json({
      id: r.id, userId: r.user_id, challengeId: r.challenge_id, status: r.status,
      progress: r.progress, startedAt: r.started_at, completedAt: r.completed_at,
    });
  }
  if (progress !== undefined) {
    if (!Number.isInteger(progress) || progress < 0) return res.status(400).json({ error: 'progress must be a non-negative integer' });
    const isComplete = progress >= current.target_value;
    const rows = await sql`
      UPDATE user_challenges SET
        progress     = ${progress},
        status       = ${isComplete ? 'completed' : 'active'},
        completed_at = ${isComplete ? sql.unsafe('now()') : null}
      WHERE id = ${id}
      RETURNING id, user_id, challenge_id, status, progress, started_at, completed_at
    `;
    const r = rows[0];
    return res.status(200).json({
      id: r.id, userId: r.user_id, challengeId: r.challenge_id, status: r.status,
      progress: r.progress, startedAt: r.started_at, completedAt: r.completed_at,
    });
  }
  return res.status(400).json({ error: 'No valid fields to update' });
}

// ─── Challenge board (Retos tab) ─────────────────────────────────────────────

/** The app's day ('YYYY-MM-DD') from ?today=, so the month follows the reader's time zone. Null when malformed. */
function appDay(req: VercelRequest): string | null {
  const today = req.query.today;
  if (today === undefined) return new Date().toISOString().slice(0, 10);
  return typeof today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : null;
}

/** The signed-in user's id; answers the request itself (and returns null) when there is none. */
async function boardUserId(req: VercelRequest, res: VercelResponse, sql: NeonQueryFunction<false, false>): Promise<string | null> {
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; res.status(status).json({ error }); return null; }
  const rows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (rows.length === 0) { res.status(401).json({ error: 'User not found' }); return null; }
  return rows[0].id as string;
}

type BoardItem = Omit<BoardChallenge, 'targetValue' | 'genreSlugs' | 'slug' | 'startsOn'> & {
  target: number; progress: number; manual: boolean; status: 'active' | 'completed';
  /** Names of the genres of a genre_books challenge. */
  genreNames: string[] | null;
  /** Who created a community challenge; null for Narrathia's own. */
  createdBy: { username: string; displayName: string } | null;
  isMine: boolean;
  /** Picture its creator uploaded (shown instead of `art`); null for the illustration. */
  imageUrl: string | null;
};

/**
 * Every challenge of the board with the reader's progress on `today` ('YYYY-MM-DD'); community challenges
 * whose last day has gone by are left out.
 * Challenges that have just reached their target are recorded as completed in user_challenges
 * (in their month, for monthly ones), which is where their Narras come from.
 */
async function loadBoard(sql: NeonQueryFunction<false, false>, userId: string, today: string): Promise<BoardItem[]> {
  const month = today.slice(0, 7);
  const monthStart = `${month}-01`;
  const [challengeRows, finishedRows, countRows, manualRows, completedRows] = await Promise.all([
    sql`SELECT c.id, c.slug, c.title, c.description, c.type, c.target_value, c.genre_slugs, c.audience, c.is_monthly,
               c.art, c.image_url, c.narra_quantity, c.narra_tier, c.starts_on::text AS starts_on, c.ends_on::text AS ends_on, c.created_by,
               u.username AS creator_username, u.display_name AS creator_name,
               (SELECT array_agg(g.name ORDER BY g.name) FROM genres g WHERE g.slug = ANY(c.genre_slugs)) AS genre_names
        FROM challenges c LEFT JOIN users u ON u.id = c.created_by
        WHERE c.audience IS NOT NULL AND (c.ends_on IS NULL OR c.ends_on >= ${today}::date)
        ORDER BY c.sort_order, c.created_at DESC, c.title`,
    sql`SELECT ub.book_id, ub.end_date::text AS end_date, b.page_count,
               COALESCE((SELECT array_agg(g.slug) FROM book_genres bg JOIN genres g ON g.id = bg.genre_id
                         WHERE bg.book_id = ub.book_id), '{}') AS genres,
               EXISTS (SELECT 1 FROM club_books cb JOIN club_members cm ON cm.club_id = cb.club_id
                       WHERE cb.book_id = ub.book_id AND cm.user_id = ub.user_id) AS in_club
        FROM user_books ub JOIN books b ON b.id = ub.book_id
        WHERE ub.user_id = ${userId} AND ub.status = 'finished'`,
    sql`SELECT
          (SELECT COUNT(*) FROM reviews WHERE user_id = ${userId})::int AS reviews_total,
          (SELECT COUNT(*) FROM reviews WHERE user_id = ${userId}
             AND created_at >= ${monthStart}::date AND created_at < ${monthStart}::date + interval '1 month')::int AS reviews_month,
          (SELECT COUNT(*) FROM posts WHERE user_id = ${userId} AND club_id IS NOT NULL)::int AS club_posts_total,
          (SELECT COUNT(*) FROM posts WHERE user_id = ${userId} AND club_id IS NOT NULL
             AND created_at >= ${monthStart}::date AND created_at < ${monthStart}::date + interval '1 month')::int AS club_posts_month`,
    sql`SELECT challenge_id, period, COUNT(*)::int AS n
        FROM challenge_books WHERE user_id = ${userId} AND period IN ('', ${month})
        GROUP BY challenge_id, period`,
    sql`SELECT challenge_id, period
        FROM user_challenges WHERE user_id = ${userId} AND status = 'completed' AND period IN ('', ${month})`,
  ]);

  const challenges: BoardChallenge[] = challengeRows.map((r) => ({
    id: r.id, slug: r.slug, title: r.title, description: r.description, type: r.type,
    targetValue: r.target_value, genreSlugs: r.genre_slugs, audience: r.audience,
    isMonthly: r.is_monthly, art: r.art, reward: r.narra_quantity, tier: r.narra_tier, startsOn: r.starts_on, endsOn: r.ends_on,
  }));
  const extra = new Map(challengeRows.map((r) => [r.id as string, r]));
  const periodFor = new Map(challenges.map((c) => [c.id, periodOf(c, month)]));
  const counts = countRows[0] ?? {};
  const manual: Record<string, number> = {};
  for (const r of manualRows) if (periodFor.get(r.challenge_id) === r.period) manual[r.challenge_id] = r.n;
  const stats: ReaderStats = {
    finished: finishedRows.map((r) => ({
      bookId: r.book_id, endDate: r.end_date, pageCount: r.page_count, genres: r.genres ?? [], inClub: !!r.in_club,
    })),
    reviews: { total: counts.reviews_total ?? 0, month: counts.reviews_month ?? 0 },
    clubPosts: { total: counts.club_posts_total ?? 0, month: counts.club_posts_month ?? 0 },
    manual,
  };
  const done = new Set(
    completedRows.filter((r) => periodFor.get(r.challenge_id) === r.period).map((r) => r.challenge_id as string),
  );

  const items: BoardItem[] = [];
  for (const c of challenges) {
    const progress = Math.min(challengeProgress(c, stats, month), c.targetValue);
    let completed = done.has(c.id);
    if (!completed && progress >= c.targetValue) {
      const period = periodOf(c, month);
      await sql`
        INSERT INTO user_challenges (user_id, challenge_id, period, status, progress, completed_at)
        VALUES (${userId}, ${c.id}, ${period}, 'completed', ${progress}, now())
        ON CONFLICT (user_id, challenge_id, period) DO UPDATE
          SET status = 'completed', progress = EXCLUDED.progress, completed_at = now()
          WHERE user_challenges.status <> 'completed'`;
      completed = true;
    }
    items.push({
      id: c.id, title: c.title, description: c.description, type: c.type, audience: c.audience,
      isMonthly: c.isMonthly, art: c.art, imageUrl: extra.get(c.id)?.image_url ?? null,
      reward: c.reward, tier: c.tier, target: c.targetValue,
      progress: completed ? c.targetValue : progress, manual: c.type === 'manual',
      status: completed ? 'completed' : 'active', endsOn: c.endsOn,
      genreNames: extra.get(c.id)?.genre_names ?? null,
      createdBy: c.audience === 'comunidad' && extra.get(c.id)?.creator_username
        ? { username: extra.get(c.id)!.creator_username, displayName: extra.get(c.id)!.creator_name }
        : null,
      isMine: c.audience === 'comunidad' && extra.get(c.id)?.created_by === userId,
    });
  }
  return items;
}

async function handleChallengeBoard(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const today = appDay(req);
  if (!today) return res.status(400).json({ error: 'today must be YYYY-MM-DD' });
  const sql = neon(process.env.DATABASE_URL!);
  const userId = await boardUserId(req, res, sql);
  if (!userId) return;
  if (req.method === 'GET') {
    const [items, annual] = await Promise.all([loadBoard(sql, userId, today), loadAnnualPart(sql, userId)]);
    return res.status(200).json({ items, ...annual });
  }
  if (await rejectBanned(sql, res, { userId })) return;
  return createUserChallenge(req, res, sql, userId, today);
}

/** Readers may create one community challenge per calendar month (of the app's day). */
const USER_CHALLENGES_PER_MONTH = 1;

/**
 * POST /api/challenge-board { title, description, type, targetValue, genreSlugs, months }: a public challenge
 * in the «Comunidad» chip, from `today` to the same day `months` later, worth userChallengeReward Narras.
 */
async function createUserChallenge(
  req: VercelRequest, res: VercelResponse, sql: NeonQueryFunction<false, false>, userId: string, today: string,
) {
  const checked = validateUserChallenge(req.body);
  if (!checked.ok) return res.status(400).json({ error: checked.error });
  const input = checked.value;
  const [countRows, genreRows] = await Promise.all([
    sql`SELECT COUNT(*)::int AS created_this_month FROM challenges
        WHERE created_by = ${userId} AND audience = 'comunidad'
          AND created_at >= ${`${today.slice(0, 7)}-01`}::date`,
    input.genreSlugs
      ? sql`SELECT slug, name FROM genres WHERE slug = ANY(${input.genreSlugs}) ORDER BY name`
      : Promise.resolve([]),
  ]);
  if ((countRows[0]?.created_this_month ?? 0) >= USER_CHALLENGES_PER_MONTH)
    return res.status(429).json({ error: 'Only one challenge a month' });
  if (input.genreSlugs && genreRows.length !== input.genreSlugs.length)
    return res.status(400).json({ error: 'Unknown genre' });
  const description =
    input.description ?? userChallengeDescription(input.type, input.targetValue, genreRows.map((g) => g.name as string));
  const rows = await sql`
    INSERT INTO challenges
      (title, description, type, target_value, genre_slugs, audience, is_monthly, art, sort_order,
       is_system, created_by, narra_tier, narra_quantity, starts_on, ends_on, image_url)
    VALUES
      (${input.title}, ${description}, ${input.type}, ${input.targetValue}, ${input.genreSlugs}, 'comunidad', false,
       ${input.type === 'genre_variety' ? 'compass' : 'books'}, 0,
       false, ${userId}, 'bronce', ${userChallengeReward(input.targetValue)},
       ${today}, ${userChallengeEnd(today, input.months)}, ${input.imageUrl})
    RETURNING id`;
  return res.status(201).json({ id: rows[0].id });
}

async function handleChallengeBoardId(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'DELETE') return deleteUserChallenge(req, res);
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const today = appDay(req);
  if (!today) return res.status(400).json({ error: 'today must be YYYY-MM-DD' });
  const sql = neon(process.env.DATABASE_URL!);
  const userId = await boardUserId(req, res, sql);
  if (!userId) return;
  const month = today.slice(0, 7);
  const item = (await loadBoard(sql, userId, today)).find((i) => i.id === req.query.id);
  if (!item) return res.status(404).json({ error: 'Challenge not found' });
  const period = item.isMonthly ? month : '';
  const books = item.manual
    ? await sql`SELECT b.id, b.title, b.author, b.cover_url
                FROM challenge_books cb JOIN books b ON b.id = cb.book_id
                WHERE cb.user_id = ${userId} AND cb.challenge_id = ${item.id} AND cb.period = ${period}
                ORDER BY cb.created_at`
    : [];
  return res.status(200).json({
    item,
    books: books.map((b) => ({ id: b.id, title: b.title, author: b.author, coverUrl: b.cover_url })),
  });
}

/**
 * DELETE /api/challenge-board/:id: a community challenge, by its creator while nobody else has completed it
 * (their Narras would go with it), or by an admin.
 */
async function deleteUserChallenge(req: VercelRequest, res: VercelResponse) {
  const sql = neon(process.env.DATABASE_URL!);
  const userId = await boardUserId(req, res, sql);
  if (!userId) return;
  const id = req.query.id as string;
  const rows = await sql`SELECT created_by, audience, image_url FROM challenges WHERE id = ${id}`;
  if (rows.length === 0) return res.status(404).json({ error: 'Challenge not found' });
  if (rows[0].audience !== 'comunidad') return res.status(403).json({ error: 'Forbidden' });
  const [roleRows, takenRows] = await Promise.all([
    sql`SELECT role FROM users WHERE id = ${userId}`,
    sql`SELECT EXISTS (SELECT 1 FROM user_challenges
                       WHERE challenge_id = ${id} AND status = 'completed' AND user_id <> ${userId}) AS taken`,
  ]);
  const isAdmin = roleRows[0]?.role === 'admin';
  if (!isAdmin && rows[0].created_by !== userId) return res.status(403).json({ error: 'Forbidden' });
  if (!isAdmin && takenRows[0]?.taken) return res.status(409).json({ error: 'Someone has already completed it' });
  await sql`DELETE FROM challenges WHERE id = ${id}`;
  await deleteUploadedImages([rows[0].image_url], 'challenge');
  return res.status(204).end();
}

/** POST /api/challenge-board/:id/books { bookId } and DELETE /api/challenge-board/:id/books/:bookId. */
async function handleChallengeBoardBooks(req: VercelRequest, res: VercelResponse) {
  const isDelete = req.method === 'DELETE' && typeof req.query.bookId === 'string';
  const isPost = req.method === 'POST' && req.query.bookId === undefined;
  if (!isDelete && !isPost) return res.status(405).json({ error: 'Method not allowed' });
  const today = appDay(req);
  if (!today) return res.status(400).json({ error: 'today must be YYYY-MM-DD' });
  const sql = neon(process.env.DATABASE_URL!);
  const userId = await boardUserId(req, res, sql);
  if (!userId) return;
  const id = req.query.id as string;
  const month = today.slice(0, 7);
  const rows = await sql`SELECT id, type, is_monthly FROM challenges WHERE id = ${id} AND audience IS NOT NULL`;
  if (rows.length === 0) return res.status(404).json({ error: 'Challenge not found' });
  const challenge = rows[0];
  if (challenge.type !== 'manual') return res.status(400).json({ error: 'Books are only picked for manual challenges' });
  const period = challenge.is_monthly ? month : '';

  if (isDelete) {
    const bookId = req.query.bookId as string;
    await sql`DELETE FROM challenge_books
              WHERE user_id = ${userId} AND challenge_id = ${id} AND period = ${period} AND book_id = ${bookId}`;
    return res.status(204).end();
  }

  const bookId = req.body?.bookId;
  if (typeof bookId !== 'string' || !bookId) return res.status(400).json({ error: 'bookId is required' });
  const owned = await sql`SELECT end_date::text AS end_date FROM user_books
                          WHERE user_id = ${userId} AND book_id = ${bookId} AND status = 'finished'`;
  if (owned.length === 0) return res.status(400).json({ error: 'The book must be finished in your library' });
  if (challenge.is_monthly && !String(owned[0].end_date ?? '').startsWith(`${month}-`))
    return res.status(400).json({ error: 'The book must be finished this month' });
  await sql`INSERT INTO challenge_books (user_id, challenge_id, period, book_id)
            VALUES (${userId}, ${id}, ${period}, ${bookId}) ON CONFLICT DO NOTHING`;
  return res.status(201).json({ ok: true });
}

// ─── Ranking ─────────────────────────────────────────────────────────────────

const RANKING_SCOPES = ['general', 'group', 'monthly'] as const;
const RANKING_SIZE = 20;

/**
 * GET /api/ranking?scope=general|group|monthly[&month=YYYY-MM].
 * Narras: each completed challenge's reward, NARRAS_PER_BOOK per finished book and
 * NARRAS_PER_ACTIVE_DAY per day with a message or comment (forum or clubs). «group» is the
 * caller and everyone who shares a club with them; «monthly» counts only what was earned in the month.
 * Answers the top RANKING_SIZE plus the caller, wherever they are.
 */
async function handleRanking(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const scope = req.query.scope ?? 'general';
  if (typeof scope !== 'string' || !(RANKING_SCOPES as readonly string[]).includes(scope))
    return res.status(400).json({ error: `scope must be one of: ${RANKING_SCOPES.join(', ')}` });
  let from: string | null = null;
  let to: string | null = null;
  if (scope === 'monthly') {
    const month = req.query.month;
    if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
      return res.status(400).json({ error: 'month must be YYYY-MM' });
    const [y, m] = month.split('-').map(Number);
    from = `${month}-01`;
    to = `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
  }
  const group = scope === 'group';
  const sql = neon(process.env.DATABASE_URL!);
  const userId = await boardUserId(req, res, sql);
  if (!userId) return;

  const rows = await sql`
    WITH earned AS (
      SELECT uc.user_id, c.narra_quantity::int AS n, uc.completed_at::date AS d
        FROM user_challenges uc JOIN challenges c ON c.id = uc.challenge_id
       WHERE uc.status = 'completed'
      UNION ALL
      SELECT user_id, ${NARRAS_PER_BOOK}::int, end_date FROM user_books WHERE status = 'finished'
      UNION ALL
      SELECT user_id, ${NARRAS_PER_ACTIVE_DAY}::int, d FROM (
        SELECT user_id, created_at::date AS d FROM posts
        UNION
        SELECT user_id, created_at::date FROM comments
      ) active_days
    ),
    totals AS (
      SELECT user_id, SUM(n)::int AS narras FROM earned
       WHERE ${from}::date IS NULL OR d BETWEEN ${from}::date AND ${to}::date
       GROUP BY user_id
    ),
    ranked AS (
      SELECT u.id, u.username, u.display_name, u.avatar_url, COALESCE(t.narras, 0) AS narras,
             ROW_NUMBER() OVER (ORDER BY COALESCE(t.narras, 0) DESC, u.display_name, u.id)::int AS rank
        FROM users u LEFT JOIN totals t ON t.user_id = u.id
       WHERE (COALESCE(t.narras, 0) > 0 OR u.id = ${userId})
         AND (${group} = false OR u.id = ${userId} OR u.id IN (
               SELECT mate.user_id FROM club_members mine
               JOIN club_members mate ON mate.club_id = mine.club_id
               WHERE mine.user_id = ${userId}))
    )
    SELECT * FROM ranked WHERE rank <= ${RANKING_SIZE} OR id = ${userId} ORDER BY rank`;

  return res.status(200).json({
    items: rows.map((r) => ({
      rank: r.rank, id: r.id, username: r.username, displayName: r.display_name,
      avatarUrl: r.avatar_url, narras: r.narras, isMe: r.id === userId,
    })),
  });
}

// ─── Annual reading challenge ────────────────────────────────────────────────
// «Más libros leídos del año»: every reader takes part. Finished books with end_date in the year count;
// the year closes on 31 December at noon (Madrid). Nothing runs on a schedule: the first request after the
// cut-off closes it (closeAnnualYears), freezing the standings and the winner in one idempotent statement.

type AnnualReader = {
  position: number; id: string; username: string; displayName: string; avatarUrl: string | null; books: number; isMe: boolean;
};
type AnnualWinner = { username: string; displayName: string; books: number };
type AnnualRanking = { year: number; closed: boolean; closesAt: string; items: AnnualReader[]; winner: AnnualWinner | null };

/** Closes every year whose cut-off has gone by and is not closed yet. Safe to run concurrently. */
async function closeAnnualYears(sql: NeonQueryFunction<false, false>, now: Date): Promise<void> {
  const due = yearsToClose(now);
  if (due.length === 0) return;
  const closed = await sql`SELECT year FROM annual_reading_winners WHERE year = ANY(${due}::smallint[])`;
  const done = new Set(closed.map((r) => Number(r.year)));
  for (const year of due.filter((y) => !done.has(y))) {
    await sql`
      WITH ranked AS (
        SELECT ub.user_id, COUNT(*)::int AS books,
               ROW_NUMBER() OVER (ORDER BY COUNT(*) DESC, MAX(ub.end_date), u.created_at, u.id)::int AS position
          FROM user_books ub JOIN users u ON u.id = ub.user_id
         WHERE ub.status = 'finished' AND ub.end_date BETWEEN ${`${year}-01-01`}::date AND ${`${year}-12-31`}::date
         GROUP BY ub.user_id, u.id
      ),
      claimed AS (
        INSERT INTO annual_reading_winners (year, user_id, books_count)
        SELECT ${year}, (SELECT user_id FROM ranked WHERE position = 1),
               COALESCE((SELECT books FROM ranked WHERE position = 1), 0)
        ON CONFLICT (year) DO NOTHING
        RETURNING year
      )
      INSERT INTO annual_reading_results (year, user_id, position, books_count)
      SELECT ${year}, user_id, position, books FROM ranked WHERE EXISTS (SELECT 1 FROM claimed)`;
  }
}

/** The standings of the current year (Madrid): the top RANKING_SIZE plus the caller, if they read anything. */
async function loadAnnualRanking(sql: NeonQueryFunction<false, false>, userId: string, now: Date): Promise<AnnualRanking> {
  await closeAnnualYears(sql, now);
  const year = madridYear(now);
  const closesAt = annualCloseAt(year).toISOString();
  const toReader = (r: Record<string, any>): AnnualReader => ({
    position: r.position, id: r.id, username: r.username, displayName: r.display_name,
    avatarUrl: r.avatar_url, books: r.books, isMe: r.id === userId,
  });
  const winnerRows = await sql`
    SELECT w.year, w.books_count, u.username, u.display_name
      FROM annual_reading_winners w LEFT JOIN users u ON u.id = w.user_id WHERE w.year = ${year}`;
  if (winnerRows.length > 0) {
    const w = winnerRows[0];
    const rows = await sql`
      SELECT r.position, u.id, u.username, u.display_name, u.avatar_url, r.books_count AS books
        FROM annual_reading_results r JOIN users u ON u.id = r.user_id
       WHERE r.year = ${year} AND (r.position <= ${RANKING_SIZE} OR r.user_id = ${userId})
       ORDER BY r.position`;
    return {
      year, closed: true, closesAt, items: rows.map(toReader),
      winner: w.username ? { username: w.username, displayName: w.display_name, books: w.books_count } : null,
    };
  }
  const rows = await sql`
    WITH ranked AS (
      SELECT u.id, u.username, u.display_name, u.avatar_url, COUNT(*)::int AS books,
             ROW_NUMBER() OVER (ORDER BY COUNT(*) DESC, MAX(ub.end_date), u.created_at, u.id)::int AS position
        FROM user_books ub JOIN users u ON u.id = ub.user_id
       WHERE ub.status = 'finished' AND ub.end_date BETWEEN ${`${year}-01-01`}::date AND ${`${year}-12-31`}::date
       GROUP BY u.id
    )
    SELECT * FROM ranked WHERE position <= ${RANKING_SIZE} OR id = ${userId} ORDER BY position`;
  return { year, closed: false, closesAt, items: rows.map(toReader), winner: null };
}

/** What the challenge's card in the board needs. */
function annualSummary(r: AnnualRanking) {
  const me = r.items.find((i) => i.isMe);
  const first = r.items.find((i) => i.position === 1);
  return {
    year: r.year,
    closed: r.closed,
    me: me ? { position: me.position, books: me.books } : null,
    leader: r.closed ? r.winner : first ? { username: first.username, displayName: first.displayName, books: first.books } : null,
  };
}

/**
 * The annual challenge's part of the board: its summary and a win still to celebrate. The year is closed
 * (if due) before looking for the win, so the winner sees it on their first visit. If anything fails (say, the
 * migration is missing), the board still answers, without the annual card.
 */
async function loadAnnualPart(sql: NeonQueryFunction<false, false>, userId: string) {
  try {
    const ranking = await loadAnnualRanking(sql, userId, new Date());
    const wins = await sql`
      SELECT year, books_count FROM annual_reading_winners WHERE user_id = ${userId} AND celebrated_at IS NULL
       ORDER BY year DESC LIMIT 1`;
    return {
      annual: annualSummary(ranking),
      annualWin: wins[0] ? { year: Number(wins[0].year), books: wins[0].books_count as number } : null,
    };
  } catch (err) {
    console.error('annual reading challenge', err);
    return { annual: null, annualWin: null };
  }
}

/** GET /api/annual-ranking: the standings of the current year (closing it first if its time has come). */
async function handleAnnualRanking(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const sql = neon(process.env.DATABASE_URL!);
  const userId = await boardUserId(req, res, sql);
  if (!userId) return;
  return res.status(200).json(await loadAnnualRanking(sql, userId, new Date()));
}

/** POST /api/annual-ranking/:year/celebrated: the winner has seen their celebration ({ celebrated: true }). 404 for anyone else. */
async function handleAnnualCelebrated(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const raw = req.query.year;
  if (typeof raw !== 'string' || !/^\d{4}$/.test(raw)) return res.status(400).json({ error: 'year must be YYYY' });
  const year = Number(raw);
  const sql = neon(process.env.DATABASE_URL!);
  const userId = await boardUserId(req, res, sql);
  if (!userId) return;
  const updated = await sql`
    UPDATE annual_reading_winners SET celebrated_at = now()
     WHERE year = ${year} AND user_id = ${userId} AND celebrated_at IS NULL RETURNING year`;
  if (updated.length > 0) return res.status(200).json({ celebrated: true });
  const winner = await sql`SELECT 1 FROM annual_reading_winners WHERE year = ${year} AND user_id = ${userId}`;
  return winner.length > 0 ? res.status(200).json({ celebrated: true }) : res.status(404).json({ error: 'Not found' });
}

// ─── Follows ───────────────────────────────────────────────────────────────

async function handleFollows(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST' && req.method !== 'DELETE')
    return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const sql      = neon(process.env.DATABASE_URL!);
  const targetId = req.query.userId as string;
  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const callerId = callerRows[0].id as string;
  if (req.method === 'GET') {
    const rows = await sql`SELECT 1 FROM user_follows WHERE follower_id = ${callerId} AND following_id = ${targetId}`;
    return res.status(200).json({ following: rows.length > 0 });
  }
  if (req.method === 'POST') {
    if (callerId === targetId) return res.status(400).json({ error: 'Cannot follow yourself' });
    const targetRows = await sql`SELECT id FROM users WHERE id = ${targetId}`;
    if (targetRows.length === 0) return res.status(404).json({ error: 'User not found' });
    const existing = await sql`SELECT 1 FROM user_follows WHERE follower_id = ${callerId} AND following_id = ${targetId}`;
    if (existing.length > 0) return res.status(409).json({ error: 'Already following this user' });
    await sql`INSERT INTO user_follows (follower_id, following_id) VALUES (${callerId}, ${targetId})`;
    return res.status(201).json({ following: true });
  }
  const existing = await sql`SELECT 1 FROM user_follows WHERE follower_id = ${callerId} AND following_id = ${targetId}`;
  if (existing.length === 0) return res.status(404).json({ error: 'Not following this user' });
  await sql`DELETE FROM user_follows WHERE follower_id = ${callerId} AND following_id = ${targetId}`;
  return res.status(204).end();
}

// ─── Clubs ─────────────────────────────────────────────────────────────────

const MAX_CLUB_NAME = 80;
const MAX_CLUB_DESCRIPTION = 500;

type ClubRow = Record<string, unknown>;
const clubJson = (r: ClubRow) => ({
  id: r.id, name: r.name, description: r.description, coverUrl: r.cover_url, isPublic: r.is_public,
  memberCount: r.member_count, isMember: r.is_member === true, createdAt: r.created_at,
  currentBook: r.current_book_id
    ? { id: r.current_book_id, title: r.current_book_title, author: r.current_book_author, coverUrl: r.current_book_cover_url }
    : null,
});

type ClubFields = { name?: string; description?: string | null; coverUrl?: string | null };

/**
 * Checks a club's name, description and emblem as sent in a body. With `partial`, absent fields are left out
 * (an edit); otherwise the name is required (a new club). Trims text; an empty description becomes null.
 */
function clubFields(body: Record<string, unknown>, partial: boolean): { error: string } | ClubFields {
  const fields: ClubFields = {};
  if (body.name !== undefined || !partial) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > MAX_CLUB_NAME) return { error: `name is required (at most ${MAX_CLUB_NAME} characters)` };
    fields.name = name;
  }
  if (body.description !== undefined) {
    if (body.description !== null && typeof body.description !== 'string') return { error: 'description must be a string' };
    const description = typeof body.description === 'string' && body.description.trim() ? body.description.trim() : null;
    if (description && description.length > MAX_CLUB_DESCRIPTION)
      return { error: `description must be at most ${MAX_CLUB_DESCRIPTION} characters` };
    fields.description = description;
  }
  if (body.coverUrl !== undefined) {
    if (!isValidClubCover(body.coverUrl)) return { error: 'coverUrl must be null, a known club emblem or a club photo' };
    fields.coverUrl = body.coverUrl;
  }
  return fields;
}

/** A club as GET /api/clubs/:id shows it to `viewer` (a Clerk id, or null), or null when it does not exist. */
async function clubDetail(sql: NeonQueryFunction<false, false>, id: string, viewer: string | null) {
  const rows = await sql`
    SELECT c.id, c.name, c.description, c.cover_url, c.is_public, c.creator_id, c.created_at, c.updated_at,
           (SELECT COUNT(*)::int FROM club_members m WHERE m.club_id = c.id) AS member_count,
           me.role AS my_role, me.role IS NOT NULL AS is_member,
           cur.id AS current_book_id, cur.title AS current_book_title,
           cur.author AS current_book_author, cur.cover_url AS current_book_cover_url
    FROM clubs c
    LEFT JOIN LATERAL (SELECT cm.role FROM club_members cm JOIN users u ON u.id = cm.user_id
                       WHERE cm.club_id = c.id AND u.clerk_id = ${viewer}) me ON true
    LEFT JOIN LATERAL (SELECT b.id, b.title, b.author, b.cover_url FROM club_books cb JOIN books b ON b.id = cb.book_id
                       WHERE cb.club_id = c.id AND cb.is_current ORDER BY cb.created_at DESC LIMIT 1) cur ON true
    WHERE c.id = ${id}
  `;
  if (rows.length === 0) return null;
  const r = rows[0];
  return { ...clubJson(r), creatorId: r.creator_id, updatedAt: r.updated_at, myRole: r.my_role ?? null };
}

/** Whether `userId` may manage a club: its creator or one of its admins. */
async function isClubAdmin(sql: NeonQueryFunction<false, false>, clubId: string, creatorId: string, userId: string) {
  if (userId === creatorId) return true;
  const rows = await sql`SELECT role FROM club_members WHERE club_id = ${clubId} AND user_id = ${userId}`;
  return rows.length > 0 && rows[0].role === 'admin';
}

async function handleClubs(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const sql = neon(process.env.DATABASE_URL!);
  if (req.method === 'GET') {
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;
    const mine = req.query.mine === 'true' ? true : req.query.mine === 'false' ? false : null;
    const clerkId = await viewerClerkId(req);
    // Only public clubs or the viewer's own are listed; `mine` keeps only theirs (true) or only the rest (false).
    const [items, countRows] = await Promise.all([
      sql`SELECT c.id, c.name, c.description, c.cover_url, c.is_public, c.created_at,
                 (SELECT COUNT(*)::int FROM club_members m WHERE m.club_id = c.id) AS member_count,
                 v.is_member, cur.id AS current_book_id, cur.title AS current_book_title,
                 cur.author AS current_book_author, cur.cover_url AS current_book_cover_url
          FROM clubs c
          CROSS JOIN LATERAL (SELECT EXISTS (SELECT 1 FROM club_members cm JOIN users u ON u.id = cm.user_id
                                             WHERE cm.club_id = c.id AND u.clerk_id = ${clerkId}) AS is_member) v
          LEFT JOIN LATERAL (SELECT b.id, b.title, b.author, b.cover_url FROM club_books cb JOIN books b ON b.id = cb.book_id
                             WHERE cb.club_id = c.id AND cb.is_current ORDER BY cb.created_at DESC LIMIT 1) cur ON true
          WHERE (c.is_public OR v.is_member) AND (${mine}::boolean IS NULL OR v.is_member = ${mine}::boolean)
          ORDER BY c.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
      sql`SELECT COUNT(*)::int AS total FROM clubs c
          CROSS JOIN LATERAL (SELECT EXISTS (SELECT 1 FROM club_members cm JOIN users u ON u.id = cm.user_id
                                             WHERE cm.club_id = c.id AND u.clerk_id = ${clerkId}) AS is_member) v
          WHERE (c.is_public OR v.is_member) AND (${mine}::boolean IS NULL OR v.is_member = ${mine}::boolean)`,
    ]);
    return res.status(200).json({ items: items.map(clubJson), total: countRows[0]?.total ?? 0, limit, offset });
  }
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  if (await rejectBanned(sql, res, { clerkId })) return;
  const fields = clubFields(req.body ?? {}, false);
  if ('error' in fields) return res.status(400).json({ error: fields.error });
  if (await overRateLimit(sql, clerkId, 'club-create')) return res.status(429).json({ error: 'Too many requests' });
  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = callerRows[0].id as string;
  // One statement, so the club never exists without its first admin.
  const inserted = await sql`
    WITH new_club AS (
      INSERT INTO clubs (name, description, cover_url, is_public, creator_id)
      VALUES (${fields.name!}, ${fields.description ?? null}, ${fields.coverUrl ?? null}, true, ${userId})
      RETURNING id, name, description, cover_url, is_public, creator_id, created_at, updated_at
    ), admin AS (
      INSERT INTO club_members (club_id, user_id, role) SELECT id, creator_id, 'admin' FROM new_club
    )
    SELECT * FROM new_club
  `;
  const club = inserted[0];
  return res.status(201).json({
    ...clubJson({ ...club, member_count: 1, is_member: true }),
    creatorId: club.creator_id, updatedAt: club.updated_at, myRole: 'admin',
  });
}

async function handleClubsId(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'PATCH' && req.method !== 'DELETE')
    return res.status(405).json({ error: 'Method not allowed' });
  const sql = neon(process.env.DATABASE_URL!);
  const id  = req.query.id as string;
  if (req.method === 'GET') {
    const viewer = await viewerClerkId(req);
    if (!(await canSeeClub(sql, id, viewer))) return res.status(404).json({ error: 'Club not found' });
    const detail = await clubDetail(sql, id, viewer);
    if (!detail) return res.status(404).json({ error: 'Club not found' });
    return res.status(200).json(detail);
  }
  const clubRows = await sql`SELECT * FROM clubs WHERE id = ${id}`;
  if (clubRows.length === 0) return res.status(404).json({ error: 'Club not found' });
  const club = clubRows[0];
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  if (req.method === 'PATCH' && (await rejectBanned(sql, res, { clerkId }))) return;
  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = callerRows[0].id as string;
  if (!(await isClubAdmin(sql, id, club.creator_id as string, userId)))
    return res.status(403).json({ error: 'Forbidden: club admin required' });
  if (req.method === 'DELETE') {
    // The club's posts go with it (ON DELETE CASCADE), and so do their images.
    const postImages = await sql`SELECT p.image_url FROM posts p WHERE p.club_id = ${id} AND p.image_url IS NOT NULL`;
    await sql`DELETE FROM clubs WHERE id = ${id}`;
    await deleteUploadedImages([club.cover_url, ...postImages.map((r) => r.image_url)], ['club', 'post']);
    return res.status(204).end();
  }
  const fields = clubFields(req.body ?? {}, true);
  if ('error' in fields) return res.status(400).json({ error: fields.error });
  const { name, description, coverUrl } = fields;
  await sql`
    UPDATE clubs SET
      name        = ${name        !== undefined ? name        : sql.unsafe('name')},
      description = ${description !== undefined ? description : sql.unsafe('description')},
      cover_url   = ${coverUrl    !== undefined ? coverUrl    : sql.unsafe('cover_url')}
    WHERE id = ${id}
  `;
  // The photo this change replaces, deleted once the new cover is saved.
  if (coverUrl !== undefined && coverUrl !== club.cover_url) await deleteUploadedImages([club.cover_url], 'club');
  return res.status(200).json(await clubDetail(sql, id, clerkId));
}

async function handleClubsIdMembers(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const sql    = neon(process.env.DATABASE_URL!);
  const clubId = req.query.id as string;
  const clubRows = await sql`SELECT id FROM clubs WHERE id = ${clubId}`;
  if (clubRows.length === 0) return res.status(404).json({ error: 'Club not found' });
  if (req.method === 'GET') {
    if (!(await canSeeClub(sql, clubId, await viewerClerkId(req)))) return res.status(404).json({ error: 'Club not found' });
    const members = await sql`
      SELECT cm.user_id, cm.role, cm.joined_at, u.username, u.display_name, u.avatar_url
      FROM club_members cm JOIN users u ON u.id = cm.user_id WHERE cm.club_id = ${clubId} ORDER BY cm.joined_at ASC
    `;
    return res.status(200).json(members.map((r) => ({
      userId: r.user_id, role: r.role, joinedAt: r.joined_at,
      username: r.username, displayName: r.display_name, avatarUrl: r.avatar_url,
    })));
  }
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = callerRows[0].id as string;
  // A club that is not public cannot be joined from outside (there are no invitations yet).
  if (!(await canSeeClub(sql, clubId, clerkId))) return res.status(404).json({ error: 'Club not found' });
  const existing = await sql`SELECT 1 FROM club_members WHERE club_id = ${clubId} AND user_id = ${userId}`;
  if (existing.length > 0) return res.status(409).json({ error: 'Already a member of this club' });
  const inserted = await sql`
    INSERT INTO club_members (club_id, user_id, role) VALUES (${clubId}, ${userId}, 'member')
    RETURNING user_id, role, joined_at
  `;
  const r = inserted[0];
  return res.status(201).json({ userId: r.user_id, role: r.role, joinedAt: r.joined_at });
}

async function handleClubsIdMembersUserId(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'DELETE' && req.method !== 'PATCH') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const sql      = neon(process.env.DATABASE_URL!);
  const clubId   = req.query.id     as string;
  const targetId = req.query.userId as string;
  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const callerId = callerRows[0].id as string;
  const memberRows = await sql`SELECT role FROM club_members WHERE club_id = ${clubId} AND user_id = ${targetId}`;
  if (memberRows.length === 0) return res.status(404).json({ error: 'Member not found in this club' });
  if (req.method === 'DELETE') {
    const isSelf = callerId === targetId;
    if (!isSelf) {
      const clubRows = await sql`SELECT creator_id FROM clubs WHERE id = ${clubId}`;
      if (clubRows.length === 0) return res.status(404).json({ error: 'Club not found' });
      const isCreator = callerId === (clubRows[0].creator_id as string);
      if (!isCreator) {
        const callerMember = await sql`SELECT role FROM club_members WHERE club_id = ${clubId} AND user_id = ${callerId}`;
        if (callerMember.length === 0 || callerMember[0].role !== 'admin')
          return res.status(403).json({ error: 'Forbidden: club admin required' });
      }
    }
    await sql`DELETE FROM club_members WHERE club_id = ${clubId} AND user_id = ${targetId}`;
    return res.status(204).end();
  }
  const clubRows = await sql`SELECT creator_id FROM clubs WHERE id = ${clubId}`;
  if (clubRows.length === 0) return res.status(404).json({ error: 'Club not found' });
  const isCreator = callerId === (clubRows[0].creator_id as string);
  if (!isCreator) {
    const callerMember = await sql`SELECT role FROM club_members WHERE club_id = ${clubId} AND user_id = ${callerId}`;
    if (callerMember.length === 0 || callerMember[0].role !== 'admin')
      return res.status(403).json({ error: 'Forbidden: club admin required' });
  }
  const { role } = req.body ?? {};
  if (role !== 'admin') return res.status(400).json({ error: "role must be 'admin'" });
  const updated = await sql`
    UPDATE club_members SET role = 'admin' WHERE club_id = ${clubId} AND user_id = ${targetId}
    RETURNING user_id, role, joined_at
  `;
  const r = updated[0];
  return res.status(200).json({ userId: r.user_id, role: r.role, joinedAt: r.joined_at });
}

async function handleClubsIdBooks(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const sql    = neon(process.env.DATABASE_URL!);
  const clubId = req.query.id as string;
  const clubRows = await sql`SELECT id, creator_id FROM clubs WHERE id = ${clubId}`;
  if (clubRows.length === 0) return res.status(404).json({ error: 'Club not found' });
  if (req.method === 'GET') {
    if (!(await canSeeClub(sql, clubId, await viewerClerkId(req)))) return res.status(404).json({ error: 'Club not found' });
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;
    const [items, countRows] = await Promise.all([
      sql`SELECT cb.id, cb.book_id, cb.added_by, cb.start_date, cb.end_date, cb.is_current, cb.created_at,
                 b.title AS book_title, b.author AS book_author, b.cover_url AS book_cover_url
          FROM club_books cb JOIN books b ON b.id = cb.book_id WHERE cb.club_id = ${clubId}
          ORDER BY cb.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
      sql`SELECT COUNT(*)::int AS total FROM club_books WHERE club_id = ${clubId}`,
    ]);
    return res.status(200).json({
      items: items.map((r) => ({
        id: r.id, isCurrent: r.is_current, startDate: r.start_date, endDate: r.end_date,
        addedBy: r.added_by, createdAt: r.created_at,
        book: { id: r.book_id, title: r.book_title, author: r.book_author, coverUrl: r.book_cover_url },
      })),
      total: countRows[0].total, limit, offset,
    });
  }
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = callerRows[0].id as string;
  if (!(await isClubAdmin(sql, clubId, clubRows[0].creator_id as string, userId)))
    return res.status(403).json({ error: 'Forbidden: club admin required' });
  const { bookId, startDate, endDate, isCurrent } = req.body ?? {};
  if (!bookId) return res.status(400).json({ error: 'bookId is required' });
  const bookRows = await sql`SELECT id FROM books WHERE id = ${bookId}`;
  if (bookRows.length === 0) return res.status(404).json({ error: 'Book not found' });
  const inserted = await sql`
    INSERT INTO club_books (club_id, book_id, added_by, start_date, end_date, is_current)
    VALUES (${clubId}, ${bookId}, ${userId}, ${startDate ?? null}, ${endDate ?? null}, ${isCurrent ?? false})
    RETURNING id, club_id, book_id, added_by, start_date, end_date, is_current, created_at
  `;
  const r = inserted[0];
  return res.status(201).json({
    id: r.id, clubId: r.club_id, bookId: r.book_id, addedBy: r.added_by,
    startDate: r.start_date, endDate: r.end_date, isCurrent: r.is_current, createdAt: r.created_at,
  });
}

/** PUT {bookId}: the club's current book (null = none). Closes the current entry and opens the new one together. */
async function handleClubsIdCurrentBook(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const sql    = neon(process.env.DATABASE_URL!);
  const clubId = req.query.id as string;
  const { bookId } = req.body ?? {};
  if (bookId !== null && typeof bookId !== 'string') return res.status(400).json({ error: 'bookId must be a book id or null' });
  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = callerRows[0].id as string;
  const clubRows = await sql`SELECT id, creator_id FROM clubs WHERE id = ${clubId}`;
  if (clubRows.length === 0) return res.status(404).json({ error: 'Club not found' });
  if (!(await isClubAdmin(sql, clubId, clubRows[0].creator_id as string, userId)))
    return res.status(403).json({ error: 'Forbidden: club admin required' });
  const currentRows = await sql`SELECT book_id FROM club_books WHERE club_id = ${clubId} AND is_current`;
  // Unchanged only when the club already reads exactly that book; a club left with several current books
  // (old data) gets fixed by any choice.
  const unchanged =
    bookId === null ? currentRows.length === 0 : currentRows.length === 1 && currentRows[0].book_id === bookId;
  if (!unchanged) {
    if (bookId !== null) {
      const bookRows = await sql`SELECT id FROM books WHERE id = ${bookId}`;
      if (bookRows.length === 0) return res.status(404).json({ error: 'Book not found' });
    }
    // Locking the club row first makes two changes at once run one after the other, so the second one
    // closes the book the first one opened instead of leaving two current books.
    await sql.transaction([
      sql`SELECT id FROM clubs WHERE id = ${clubId} FOR UPDATE`,
      sql`UPDATE club_books SET is_current = false, end_date = COALESCE(end_date, CURRENT_DATE)
          WHERE club_id = ${clubId} AND is_current`,
      ...(bookId !== null
        ? [sql`INSERT INTO club_books (club_id, book_id, added_by, start_date, is_current)
               VALUES (${clubId}, ${bookId}, ${userId}, CURRENT_DATE, true)`]
        : []),
    ]);
  }
  return res.status(200).json(await clubDetail(sql, clubId, clerkId));
}

async function handleClubsIdBooksBookId(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'PATCH' && req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const sql     = neon(process.env.DATABASE_URL!);
  const clubId  = req.query.id     as string;
  const entryId = req.query.bookId as string;
  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const callerId = callerRows[0].id as string;
  const clubRows = await sql`SELECT creator_id FROM clubs WHERE id = ${clubId}`;
  if (clubRows.length === 0) return res.status(404).json({ error: 'Club not found' });
  const isCreator = callerId === (clubRows[0].creator_id as string);
  if (!isCreator) {
    const memberRows = await sql`SELECT role FROM club_members WHERE club_id = ${clubId} AND user_id = ${callerId}`;
    if (memberRows.length === 0 || memberRows[0].role !== 'admin')
      return res.status(403).json({ error: 'Forbidden: club admin required' });
  }
  const entryRows = await sql`SELECT id FROM club_books WHERE id = ${entryId} AND club_id = ${clubId}`;
  if (entryRows.length === 0) return res.status(404).json({ error: 'Club book entry not found' });
  if (req.method === 'DELETE') {
    await sql`DELETE FROM club_books WHERE id = ${entryId}`;
    return res.status(204).end();
  }
  const { isCurrent, startDate, endDate } = req.body ?? {};
  const rows = await sql`
    UPDATE club_books SET
      is_current = ${isCurrent !== undefined ? isCurrent : sql.unsafe('is_current')},
      start_date = ${startDate !== undefined ? startDate : sql.unsafe('start_date')},
      end_date   = ${endDate   !== undefined ? endDate   : sql.unsafe('end_date')}
    WHERE id = ${entryId}
    RETURNING id, club_id, book_id, added_by, start_date, end_date, is_current, created_at
  `;
  const r = rows[0];
  return res.status(200).json({
    id: r.id, clubId: r.club_id, bookId: r.book_id, addedBy: r.added_by,
    startDate: r.start_date, endDate: r.end_date, isCurrent: r.is_current, createdAt: r.created_at,
  });
}

// ─── Posts ─────────────────────────────────────────────────────────────────

const POST_CATEGORIES = ['recomendaciones', 'preguntas', 'varios'] as const;
const MAX_FORUM_TEXT = 2000;
const MAX_POST_TITLE = 120;

/** The Clerk id of whoever asks, or null when the request has no valid session (public endpoints). */
async function viewerClerkId(req: VercelRequest): Promise<string | null> {
  if (!req.headers.authorization) return null;
  try { return (await requireAuth(req)).clerkId; }
  catch { return null; }
}

/** Whether a club exists and the viewer may read it: it is public, or they are a member. */
async function canSeeClub(sql: NeonQueryFunction<false, false>, clubId: string, clerkId: string | null): Promise<boolean> {
  const rows = await sql`
    SELECT c.is_public,
           EXISTS (SELECT 1 FROM club_members cm JOIN users u ON u.id = cm.user_id
                   WHERE cm.club_id = c.id AND u.clerk_id = ${clerkId}) AS is_member
    FROM clubs c WHERE c.id = ${clubId}
  `;
  return rows.length > 0 && (rows[0].is_public === true || rows[0].is_member === true);
}

/** Trimmed forum text, or null when it is empty or longer than MAX_FORUM_TEXT. */
function forumText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text && text.length <= MAX_FORUM_TEXT ? text : null;
}

type PostRow = Record<string, unknown>;
const postJson = (r: PostRow) => ({
  id: r.id, title: r.title, content: r.content, category: r.category, clubId: r.club_id, bookId: r.book_id,
  imageUrl: r.image_url ?? null, likeCount: r.like_count, commentCount: r.comment_count, likedByMe: r.liked_by_me === true,
  createdAt: r.created_at,
  user: { id: r.user_id, username: r.username, displayName: r.display_name, avatarUrl: r.avatar_url },
});

async function handlePosts(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const sql = neon(process.env.DATABASE_URL!);
  if (req.method === 'GET') {
    const clubId   = typeof req.query.clubId   === 'string' ? req.query.clubId   : null;
    const bookId   = typeof req.query.bookId   === 'string' ? req.query.bookId   : null;
    const category = typeof req.query.category === 'string' ? req.query.category : null;
    if (category !== null && !(POST_CATEGORIES as readonly string[]).includes(category))
      return res.status(400).json({ error: `category must be one of: ${POST_CATEGORIES.join(', ')}` });
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;
    const clerkId = await viewerClerkId(req);
    if (clubId && !(await canSeeClub(sql, clubId, clerkId))) return res.status(404).json({ error: 'Club not found' });
    const [items, countRows] = await Promise.all([
      sql`
        SELECT p.id, p.title, p.content, p.category, p.club_id, p.book_id, p.image_url, p.created_at,
               u.id AS user_id, u.username, u.display_name, u.avatar_url,
               (SELECT COUNT(*)::int FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
               (SELECT COUNT(*)::int FROM comments c WHERE c.post_id = p.id) AS comment_count,
               EXISTS (SELECT 1 FROM post_likes pl JOIN users v ON v.id = pl.user_id
                       WHERE pl.post_id = p.id AND v.clerk_id = ${clerkId}) AS liked_by_me
        FROM posts p JOIN users u ON u.id = p.user_id
        WHERE ((${clubId}::text IS NULL AND p.club_id IS NULL) OR p.club_id = ${clubId}::uuid)
          AND (${bookId}::text IS NULL OR p.book_id = ${bookId}::uuid)
          AND (${category}::text IS NULL OR p.category = ${category})
        ORDER BY p.created_at DESC LIMIT ${limit} OFFSET ${offset}
      `,
      sql`
        SELECT COUNT(*)::int AS total FROM posts p
        WHERE ((${clubId}::text IS NULL AND p.club_id IS NULL) OR p.club_id = ${clubId}::uuid)
          AND (${bookId}::text IS NULL OR p.book_id = ${bookId}::uuid)
          AND (${category}::text IS NULL OR p.category = ${category})
      `,
    ]);
    return res.status(200).json({ items: items.map(postJson), total: countRows[0]?.total ?? 0, limit, offset });
  }
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  if (await rejectBanned(sql, res, { clerkId })) return;
  const { title, content, category = 'varios', clubId, bookId, imageUrl = null } = req.body ?? {};
  const text = forumText(content);
  if (!text) return res.status(400).json({ error: `content is required (at most ${MAX_FORUM_TEXT} characters)` });
  if (!(POST_CATEGORIES as readonly string[]).includes(category))
    return res.status(400).json({ error: `category must be one of: ${POST_CATEGORIES.join(', ')}` });
  const cleanTitle = typeof title === 'string' && title.trim() ? title.trim() : null;
  if (cleanTitle && cleanTitle.length > MAX_POST_TITLE)
    return res.status(400).json({ error: `title must be at most ${MAX_POST_TITLE} characters` });
  if (imageUrl !== null && !isUploadedImage(imageUrl, 'post'))
    return res.status(400).json({ error: 'imageUrl must be an image uploaded for posts' });
  if (await overRateLimit(sql, clerkId, 'post-create')) return res.status(429).json({ error: 'Too many requests' });
  const callerRows = await sql`SELECT id, username, display_name, avatar_url FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const caller = callerRows[0];
  const userId = caller.id as string;
  if (clubId) {
    const clubRows = await sql`SELECT id FROM clubs WHERE id = ${clubId}`;
    if (clubRows.length === 0) return res.status(404).json({ error: 'Club not found' });
    const memberRows = await sql`SELECT 1 FROM club_members WHERE club_id = ${clubId} AND user_id = ${userId}`;
    if (memberRows.length === 0) return res.status(403).json({ error: 'Forbidden: must be a member of this club' });
  }
  const inserted = await sql`
    INSERT INTO posts (user_id, title, content, category, club_id, book_id, image_url)
    VALUES (${userId}, ${cleanTitle}, ${text}, ${category}, ${clubId ?? null}, ${bookId ?? null}, ${imageUrl})
    RETURNING id, title, content, category, club_id, book_id, image_url, created_at
  `;
  return res.status(201).json(postJson({
    ...inserted[0], like_count: 0, comment_count: 0, liked_by_me: false,
    user_id: userId, username: caller.username, display_name: caller.display_name, avatar_url: caller.avatar_url,
  }));
}

async function handlePostsId(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'PATCH' && req.method !== 'DELETE')
    return res.status(405).json({ error: 'Method not allowed' });
  const sql = neon(process.env.DATABASE_URL!);
  const id  = req.query.id as string;
  const viewer = await viewerClerkId(req);
  const postRows = await sql`
    SELECT p.id, p.user_id, p.title, p.content, p.category, p.club_id, p.book_id, p.image_url, p.created_at, p.updated_at,
           u.username, u.display_name, u.avatar_url,
           (SELECT COUNT(*)::int FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
           (SELECT COUNT(*)::int FROM comments c WHERE c.post_id = p.id) AS comment_count,
           EXISTS (SELECT 1 FROM post_likes pl JOIN users v ON v.id = pl.user_id
                   WHERE pl.post_id = p.id AND v.clerk_id = ${viewer}) AS liked_by_me
    FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ${id}
  `;
  if (postRows.length === 0) return res.status(404).json({ error: 'Post not found' });
  const post = postRows[0];
  if (req.method === 'GET') {
    if (post.club_id && !(await canSeeClub(sql, post.club_id as string, viewer)))
      return res.status(404).json({ error: 'Post not found' });
    return res.status(200).json({ ...postJson(post), updatedAt: post.updated_at });
  }
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  if (req.method === 'PATCH' && (await rejectBanned(sql, res, { clerkId }))) return;
  const callerRows = await sql`SELECT id, role FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const caller    = callerRows[0];
  const isAuthor  = caller.id === (post.user_id as string);
  const isAdmin   = caller.role === 'admin';
  if (!isAuthor && !isAdmin) return res.status(403).json({ error: 'Forbidden: author or admin required' });
  if (req.method === 'DELETE') {
    await sql`DELETE FROM posts WHERE id = ${id}`;
    await deleteUploadedImages([post.image_url], 'post');
    return res.status(204).end();
  }
  const { title, content } = req.body ?? {};
  const rows = await sql`
    UPDATE posts SET
      title   = ${title   !== undefined ? title   : sql.unsafe('title')},
      content = ${content !== undefined ? content : sql.unsafe('content')}
    WHERE id = ${id}
    RETURNING id, user_id, title, content, club_id, book_id, created_at, updated_at
  `;
  const r = rows[0];
  return res.status(200).json({
    id: r.id, userId: r.user_id, title: r.title, content: r.content,
    clubId: r.club_id, bookId: r.book_id, createdAt: r.created_at, updatedAt: r.updated_at,
  });
}

async function handlePostsIdLike(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const sql    = neon(process.env.DATABASE_URL!);
  const postId = req.query.id as string;
  const postRows = await sql`SELECT id, club_id FROM posts WHERE id = ${postId}`;
  if (postRows.length === 0) return res.status(404).json({ error: 'Post not found' });
  if (postRows[0].club_id && !(await canSeeClub(sql, postRows[0].club_id as string, clerkId)))
    return res.status(404).json({ error: 'Post not found' });
  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const userId = callerRows[0].id as string;
  const existing = await sql`SELECT 1 FROM post_likes WHERE post_id = ${postId} AND user_id = ${userId}`;
  let liked: boolean;
  if (existing.length > 0) {
    await sql`DELETE FROM post_likes WHERE post_id = ${postId} AND user_id = ${userId}`;
    liked = false;
  } else {
    await sql`INSERT INTO post_likes (post_id, user_id) VALUES (${postId}, ${userId})`;
    liked = true;
  }
  const countRows = await sql`SELECT COUNT(*)::int AS total FROM post_likes WHERE post_id = ${postId}`;
  return res.status(200).json({ liked, likeCount: countRows[0].total });
}

async function handlePostsIdComments(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const sql    = neon(process.env.DATABASE_URL!);
  const postId = req.query.id as string;
  const postRows = await sql`SELECT id, club_id FROM posts WHERE id = ${postId}`;
  if (postRows.length === 0) return res.status(404).json({ error: 'Post not found' });
  const postClubId = postRows[0].club_id as string | null;
  if (req.method === 'GET') {
    if (postClubId && !(await canSeeClub(sql, postClubId, await viewerClerkId(req))))
      return res.status(404).json({ error: 'Post not found' });
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;
    const [items, countRows] = await Promise.all([
      sql`SELECT c.id, c.content, c.created_at, u.id AS user_id, u.username, u.display_name, u.avatar_url
          FROM comments c JOIN users u ON u.id = c.user_id WHERE c.post_id = ${postId}
          ORDER BY c.created_at ASC LIMIT ${limit} OFFSET ${offset}`,
      sql`SELECT COUNT(*)::int AS total FROM comments WHERE post_id = ${postId}`,
    ]);
    return res.status(200).json({
      items: items.map((r) => ({
        id: r.id, content: r.content, createdAt: r.created_at,
        user: { id: r.user_id, username: r.username, displayName: r.display_name, avatarUrl: r.avatar_url },
      })),
      total: countRows[0].total, limit, offset,
    });
  }
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  if (await rejectBanned(sql, res, { clerkId })) return;
  if (postClubId && !(await canSeeClub(sql, postClubId, clerkId))) return res.status(404).json({ error: 'Post not found' });
  const text = forumText((req.body ?? {}).content);
  if (!text) return res.status(400).json({ error: `content is required (at most ${MAX_FORUM_TEXT} characters)` });
  if (await overRateLimit(sql, clerkId, 'comment-create')) return res.status(429).json({ error: 'Too many requests' });
  const callerRows = await sql`SELECT id, username, display_name, avatar_url FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const caller = callerRows[0];
  const inserted = await sql`
    INSERT INTO comments (post_id, user_id, content) VALUES (${postId}, ${caller.id}, ${text})
    RETURNING id, post_id, user_id, content, created_at
  `;
  const r = inserted[0];
  return res.status(201).json({
    id: r.id, postId: r.post_id, content: r.content, createdAt: r.created_at,
    user: { id: caller.id, username: caller.username, displayName: caller.display_name, avatarUrl: caller.avatar_url },
  });
}

// ─── Comments ──────────────────────────────────────────────────────────────

async function handleCommentsId(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'PATCH' && req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed' });
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; return res.status(status).json({ error }); }
  const sql = neon(process.env.DATABASE_URL!);
  if (req.method === 'PATCH' && (await rejectBanned(sql, res, { clerkId }))) return;
  const id  = req.query.id as string;
  const commentRows = await sql`
    SELECT c.id, c.user_id, c.content, c.post_id, c.created_at, c.updated_at, p.user_id AS post_author_id
    FROM comments c JOIN posts p ON p.id = c.post_id WHERE c.id = ${id}
  `;
  if (commentRows.length === 0) return res.status(404).json({ error: 'Comment not found' });
  const comment = commentRows[0];
  const callerRows = await sql`SELECT id, role FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) return res.status(401).json({ error: 'User not found' });
  const caller          = callerRows[0];
  const isCommentAuthor = caller.id === (comment.user_id      as string);
  const isPostAuthor    = caller.id === (comment.post_author_id as string);
  const isAdmin         = caller.role === 'admin';
  if (req.method === 'PATCH') {
    if (!isCommentAuthor) return res.status(403).json({ error: 'Forbidden: only the comment author can edit' });
    const { content } = req.body ?? {};
    if (!content) return res.status(400).json({ error: 'content is required' });
    const rows = await sql`
      UPDATE comments SET content = ${content} WHERE id = ${id}
      RETURNING id, post_id, user_id, content, created_at, updated_at
    `;
    const r = rows[0];
    return res.status(200).json({
      id: r.id, postId: r.post_id, userId: r.user_id, content: r.content,
      createdAt: r.created_at, updatedAt: r.updated_at,
    });
  }
  if (!isCommentAuthor && !isPostAuthor && !isAdmin)
    return res.status(403).json({ error: 'Forbidden: insufficient permissions' });
  await sql`DELETE FROM comments WHERE id = ${id}`;
  return res.status(204).end();
}

// ─── Admin panel ───────────────────────────────────────────────────────────

type Sql = NeonQueryFunction<false, false>;

/** The caller's users.id when they are an admin; otherwise answers 401/403 and returns null. */
async function requireAdmin(req: VercelRequest, res: VercelResponse, sql: Sql): Promise<string | null> {
  let clerkId: string;
  try { ({ clerkId } = await requireAuth(req)); }
  catch (err) { const { status, error } = err as AuthError; res.status(status).json({ error }); return null; }
  const rows = await sql`SELECT id, role FROM users WHERE clerk_id = ${clerkId}`;
  if (rows.length === 0) { res.status(401).json({ error: 'User not found' }); return null; }
  if (rows[0].role !== 'admin') { res.status(403).json({ error: 'Forbidden: admin role required' }); return null; }
  return rows[0].id as string;
}

/** The admin_actions row for an action, to run in the same transaction as the change it records. */
function logAction(sql: Sql, adminId: string, action: string, targetType: string, targetId: string, details: Record<string, unknown>) {
  return sql`INSERT INTO admin_actions (admin_id, action, target_type, target_id, details)
             VALUES (${adminId}, ${action}, ${targetType}, ${targetId}, ${JSON.stringify(details)}::jsonb)`;
}

/** ?limit (20 by default, at most 50), ?offset and ?q as an ILIKE pattern (null when there is no search). */
function adminPage(req: VercelRequest) {
  const limit  = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 50);
  const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const like = q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
  return { limit, offset, like };
}

const excerpt = (text: unknown) => String(text ?? '').slice(0, 120);
const adminUser = (r: Record<string, any>) =>
  (r.user_id ? { id: r.user_id, username: r.username, displayName: r.display_name } : null);

/** /api/admin/…: the admin panel. Every route needs users.role = 'admin'; every change is logged in admin_actions. */
async function handleAdmin(req: VercelRequest, res: VercelResponse, parts: string[]) {
  const sql = neon(process.env.DATABASE_URL!);
  const adminId = await requireAdmin(req, res, sql);
  if (!adminId) return;
  const [resource, id, sub] = parts;
  const m = req.method;
  if (id !== undefined && !UUID.test(id)) return res.status(404).json({ error: 'Not found' });
  if (parts.length === 1 && m === 'GET') {
    if (resource === 'posts')      return adminListPosts(req, res, sql);
    if (resource === 'comments')   return adminListComments(req, res, sql);
    if (resource === 'challenges') return adminListChallenges(req, res, sql);
    if (resource === 'users')      return adminListUsers(req, res, sql);
    if (resource === 'books')      return adminListBooks(req, res, sql);
    if (resource === 'actions')    return adminListActions(req, res, sql);
  }
  if (parts.length === 2 && m === 'PATCH' && resource === 'books') return adminEditBook(req, res, sql, adminId, id);
  if (parts.length === 2 && m === 'GET' && resource === 'users') return adminGetUser(res, sql, id);
  if (parts.length === 3 && resource === 'users' && sub === 'ban') {
    if (m === 'PUT')    return adminBan(req, res, sql, adminId, id);
    if (m === 'DELETE') return adminUnban(res, sql, adminId, id);
  }
  if (parts.length === 2 && m === 'DELETE') {
    if (resource === 'posts')      return adminDeletePost(res, sql, adminId, id);
    if (resource === 'comments')   return adminDeleteComment(res, sql, adminId, id);
    if (resource === 'challenges') return adminDeleteChallenge(res, sql, adminId, id);
  }
  return res.status(404).json({ error: 'Not found' });
}

async function adminListPosts(req: VercelRequest, res: VercelResponse, sql: Sql) {
  const { limit, offset, like } = adminPage(req);
  const [items, countRows] = await Promise.all([
    sql`SELECT p.id, p.title, p.content, p.image_url, p.created_at, p.club_id, c.name AS club_name,
               u.id AS user_id, u.username, u.display_name,
               (SELECT COUNT(*)::int FROM comments cm WHERE cm.post_id = p.id) AS comment_count
        FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN clubs c ON c.id = p.club_id
        WHERE (${like}::text IS NULL OR p.title ILIKE ${like} OR p.content ILIKE ${like}
               OR u.username ILIKE ${like} OR u.display_name ILIKE ${like})
        ORDER BY p.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
    sql`SELECT COUNT(*)::int AS total FROM posts p JOIN users u ON u.id = p.user_id
        WHERE (${like}::text IS NULL OR p.title ILIKE ${like} OR p.content ILIKE ${like}
               OR u.username ILIKE ${like} OR u.display_name ILIKE ${like})`,
  ]);
  return res.status(200).json({
    items: items.map((r) => ({
      id: r.id, title: r.title, content: r.content, imageUrl: r.image_url, createdAt: r.created_at,
      commentCount: r.comment_count, club: r.club_id ? { id: r.club_id, name: r.club_name } : null, user: adminUser(r),
    })),
    total: countRows[0]?.total ?? 0, limit, offset,
  });
}

async function adminDeletePost(res: VercelResponse, sql: Sql, adminId: string, id: string) {
  const rows = await sql`SELECT p.id, p.title, p.content, p.image_url, u.username
                         FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ${id}`;
  if (rows.length === 0) return res.status(404).json({ error: 'Post not found' });
  const post = rows[0];
  await sql.transaction([
    sql`DELETE FROM posts WHERE id = ${id}`,
    logAction(sql, adminId, 'delete_post', 'post', id, { title: post.title, excerpt: excerpt(post.content), author: post.username }),
  ]);
  await deleteUploadedImages([post.image_url], 'post');
  return res.status(204).end();
}

async function adminListComments(req: VercelRequest, res: VercelResponse, sql: Sql) {
  const { limit, offset, like } = adminPage(req);
  const [items, countRows] = await Promise.all([
    sql`SELECT cm.id, cm.content, cm.created_at, p.id AS post_id, p.title AS post_title, p.content AS post_content,
               u.id AS user_id, u.username, u.display_name
        FROM comments cm JOIN posts p ON p.id = cm.post_id JOIN users u ON u.id = cm.user_id
        WHERE (${like}::text IS NULL OR cm.content ILIKE ${like} OR u.username ILIKE ${like} OR u.display_name ILIKE ${like})
        ORDER BY cm.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
    sql`SELECT COUNT(*)::int AS total FROM comments cm JOIN users u ON u.id = cm.user_id
        WHERE (${like}::text IS NULL OR cm.content ILIKE ${like} OR u.username ILIKE ${like} OR u.display_name ILIKE ${like})`,
  ]);
  return res.status(200).json({
    items: items.map((r) => ({
      id: r.id, content: r.content, createdAt: r.created_at,
      post: { id: r.post_id, title: r.post_title, excerpt: excerpt(r.post_content) }, user: adminUser(r),
    })),
    total: countRows[0]?.total ?? 0, limit, offset,
  });
}

async function adminDeleteComment(res: VercelResponse, sql: Sql, adminId: string, id: string) {
  const rows = await sql`SELECT cm.id, cm.content, u.username
                         FROM comments cm JOIN users u ON u.id = cm.user_id WHERE cm.id = ${id}`;
  if (rows.length === 0) return res.status(404).json({ error: 'Comment not found' });
  await sql.transaction([
    sql`DELETE FROM comments WHERE id = ${id}`,
    logAction(sql, adminId, 'delete_comment', 'comment', id, { excerpt: excerpt(rows[0].content), author: rows[0].username }),
  ]);
  return res.status(204).end();
}

async function adminListChallenges(req: VercelRequest, res: VercelResponse, sql: Sql) {
  const { limit, offset, like } = adminPage(req);
  const [items, countRows] = await Promise.all([
    sql`SELECT ch.id, ch.title, ch.description, ch.created_at, ch.starts_on, ch.ends_on, ch.image_url,
               (SELECT COUNT(*)::int FROM user_challenges uc WHERE uc.challenge_id = ch.id AND uc.status = 'completed') AS completed_count,
               u.id AS user_id, u.username, u.display_name
        FROM challenges ch LEFT JOIN users u ON u.id = ch.created_by
        WHERE ch.audience = 'comunidad'
          AND (${like}::text IS NULL OR ch.title ILIKE ${like} OR ch.description ILIKE ${like} OR u.username ILIKE ${like})
        ORDER BY ch.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
    sql`SELECT COUNT(*)::int AS total FROM challenges ch LEFT JOIN users u ON u.id = ch.created_by
        WHERE ch.audience = 'comunidad'
          AND (${like}::text IS NULL OR ch.title ILIKE ${like} OR ch.description ILIKE ${like} OR u.username ILIKE ${like})`,
  ]);
  return res.status(200).json({
    items: items.map((r) => ({
      id: r.id, title: r.title, description: r.description, createdAt: r.created_at,
      startsOn: r.starts_on, endsOn: r.ends_on, imageUrl: r.image_url, completedCount: r.completed_count,
      creator: adminUser(r),
    })),
    total: countRows[0]?.total ?? 0, limit, offset,
  });
}

async function adminDeleteChallenge(res: VercelResponse, sql: Sql, adminId: string, id: string) {
  const rows = await sql`SELECT id, title, audience, image_url FROM challenges WHERE id = ${id}`;
  if (rows.length === 0) return res.status(404).json({ error: 'Challenge not found' });
  // Narrathia's own challenges are not deleted from the panel: only the community's.
  if (rows[0].audience !== 'comunidad') return res.status(403).json({ error: 'Only community challenges can be deleted' });
  await sql.transaction([
    sql`DELETE FROM challenges WHERE id = ${id}`,
    logAction(sql, adminId, 'delete_challenge', 'challenge', id, { title: rows[0].title }),
  ]);
  await deleteUploadedImages([rows[0].image_url], 'challenge');
  return res.status(204).end();
}

const MAX_BAN_REASON = 300;

const adminUserJson = (r: Record<string, any>) => ({
  id: r.id, username: r.username, displayName: r.display_name, avatarUrl: r.avatar_url, role: r.role,
  bannedAt: r.banned_at ?? null, createdAt: r.created_at,
});

async function adminListUsers(req: VercelRequest, res: VercelResponse, sql: Sql) {
  const { limit, offset, like } = adminPage(req);
  const bannedOnly = req.query.banned === '1';
  const [items, countRows] = await Promise.all([
    sql`SELECT u.id, u.username, u.display_name, u.avatar_url, u.role, u.banned_at, u.created_at
        FROM users u WHERE (${like}::text IS NULL OR u.username ILIKE ${like} OR u.display_name ILIKE ${like})
          AND (NOT ${bannedOnly}::boolean OR u.banned_at IS NOT NULL)
        ORDER BY u.username LIMIT ${limit} OFFSET ${offset}`,
    sql`SELECT COUNT(*)::int AS total FROM users u
        WHERE (${like}::text IS NULL OR u.username ILIKE ${like} OR u.display_name ILIKE ${like})
          AND (NOT ${bannedOnly}::boolean OR u.banned_at IS NOT NULL)`,
  ]);
  return res.status(200).json({ items: items.map(adminUserJson), total: countRows[0]?.total ?? 0, limit, offset });
}

async function adminGetUser(res: VercelResponse, sql: Sql, id: string) {
  const rows = await sql`
    SELECT u.id, u.username, u.display_name, u.avatar_url, u.role, u.banned_at, u.ban_reason, u.created_at,
           (SELECT COUNT(*)::int FROM posts p WHERE p.user_id = u.id) AS posts,
           (SELECT COUNT(*)::int FROM comments c WHERE c.user_id = u.id) AS comments,
           (SELECT COUNT(*)::int FROM user_books ub WHERE ub.user_id = u.id AND ub.status = 'finished') AS books_read,
           (SELECT COUNT(*)::int FROM club_members cm WHERE cm.user_id = u.id) AS clubs,
           (SELECT COUNT(*)::int FROM challenges ch WHERE ch.created_by = u.id) AS challenges
    FROM users u WHERE u.id = ${id}`;
  if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
  const r = rows[0];
  return res.status(200).json({
    ...adminUserJson(r), banReason: r.ban_reason ?? null,
    counts: { posts: r.posts, comments: r.comments, booksRead: r.books_read, clubs: r.clubs, challenges: r.challenges },
  });
}

async function adminBan(req: VercelRequest, res: VercelResponse, sql: Sql, adminId: string, id: string) {
  const raw = (req.body ?? {}).reason;
  if (raw !== undefined && raw !== null && typeof raw !== 'string') return res.status(400).json({ error: 'reason must be text' });
  const reason = typeof raw === 'string' && raw.trim() ? raw.trim() : null;
  if (reason && reason.length > MAX_BAN_REASON) return res.status(400).json({ error: `reason must be at most ${MAX_BAN_REASON} characters` });
  if (id === adminId) return res.status(400).json({ error: 'An admin cannot ban themselves' });
  const rows = await sql`SELECT id, username, role FROM users WHERE id = ${id}`;
  if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
  if (rows[0].role === 'admin') return res.status(403).json({ error: 'Admins cannot be banned' });
  // Banning again only updates the reason: the ban keeps its first date.
  const [updated] = await sql.transaction([
    sql`UPDATE users SET banned_at = COALESCE(banned_at, now()), ban_reason = ${reason} WHERE id = ${id}
        RETURNING id, username, display_name, avatar_url, role, banned_at, ban_reason, created_at`,
    logAction(sql, adminId, 'ban_user', 'user', id, { username: rows[0].username, reason }),
  ]);
  const r = (updated as Record<string, any>[])[0];
  return res.status(200).json({ ...adminUserJson(r), banReason: r.ban_reason ?? null });
}

async function adminUnban(res: VercelResponse, sql: Sql, adminId: string, id: string) {
  const rows = await sql`SELECT id, username, role FROM users WHERE id = ${id}`;
  if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
  const [updated] = await sql.transaction([
    sql`UPDATE users SET banned_at = NULL, ban_reason = NULL WHERE id = ${id}
        RETURNING id, username, display_name, avatar_url, role, banned_at, ban_reason, created_at`,
    logAction(sql, adminId, 'unban_user', 'user', id, { username: rows[0].username }),
  ]);
  const r = (updated as Record<string, any>[])[0];
  return res.status(200).json({ ...adminUserJson(r), banReason: null });
}

/** What a catalogue book can lack, for GET /api/admin/books?missing=. */
const BOOK_GAPS = ['cover', 'pages', 'synopsis', 'publisher', 'genres', 'isbn'] as const;

function bookGaps(r: Record<string, any>): string[] {
  const has: Record<(typeof BOOK_GAPS)[number], boolean> = {
    cover: !!r.cover_url, pages: r.page_count != null, synopsis: !!r.synopsis, publisher: !!r.publisher,
    genres: Array.isArray(r.genres) && r.genres.length > 0, isbn: !!r.isbn,
  };
  return BOOK_GAPS.filter((g) => !has[g]);
}

async function adminListBooks(req: VercelRequest, res: VercelResponse, sql: Sql) {
  const { limit, offset, like } = adminPage(req);
  const missing = typeof req.query.missing === 'string' && req.query.missing ? req.query.missing : null;
  if (missing !== null && missing !== 'any' && !(BOOK_GAPS as readonly string[]).includes(missing))
    return res.status(400).json({ error: `missing must be any or one of: ${BOOK_GAPS.join(', ')}` });
  const [items, countRows] = await Promise.all([
    sql`SELECT b.id, b.title, b.author, b.type, b.isbn, b.synopsis, b.cover_url, b.page_count,
               to_char(b.published_date, 'YYYY-MM-DD') AS published_date, b.publisher, b.language,
               COALESCE((SELECT json_agg(json_build_object('slug', g.slug, 'name', g.name) ORDER BY g.name)
                         FROM book_genres bg JOIN genres g ON g.id = bg.genre_id WHERE bg.book_id = b.id), '[]') AS genres
        FROM books b WHERE (${like}::text IS NULL OR b.title ILIKE ${like} OR b.author ILIKE ${like} OR b.isbn ILIKE ${like})
          AND (${missing}::text IS NULL
               OR (${missing} IN ('any', 'cover')     AND b.cover_url IS NULL)
               OR (${missing} IN ('any', 'pages')     AND b.page_count IS NULL)
               OR (${missing} IN ('any', 'synopsis')  AND b.synopsis IS NULL)
               OR (${missing} IN ('any', 'publisher') AND b.publisher IS NULL)
               OR (${missing} IN ('any', 'isbn')      AND b.isbn IS NULL)
               OR (${missing} IN ('any', 'genres')    AND NOT EXISTS (SELECT 1 FROM book_genres x WHERE x.book_id = b.id)))
        ORDER BY b.title, b.id LIMIT ${limit} OFFSET ${offset}`,
    sql`SELECT COUNT(*)::int AS total FROM books b
        WHERE (${like}::text IS NULL OR b.title ILIKE ${like} OR b.author ILIKE ${like} OR b.isbn ILIKE ${like})
          AND (${missing}::text IS NULL
               OR (${missing} IN ('any', 'cover')     AND b.cover_url IS NULL)
               OR (${missing} IN ('any', 'pages')     AND b.page_count IS NULL)
               OR (${missing} IN ('any', 'synopsis')  AND b.synopsis IS NULL)
               OR (${missing} IN ('any', 'publisher') AND b.publisher IS NULL)
               OR (${missing} IN ('any', 'isbn')      AND b.isbn IS NULL)
               OR (${missing} IN ('any', 'genres')    AND NOT EXISTS (SELECT 1 FROM book_genres x WHERE x.book_id = b.id)))`,
  ]);
  return res.status(200).json({
    items: items.map((r) => ({
      id: r.id, title: r.title, author: r.author, type: r.type, isbn: r.isbn, synopsis: r.synopsis,
      coverUrl: r.cover_url, pageCount: r.page_count, publishedDate: r.published_date, publisher: r.publisher,
      language: r.language, genres: r.genres ?? [], missing: bookGaps(r),
    })),
    total: countRows[0]?.total ?? 0, limit, offset,
  });
}

/** Fields of PATCH /api/admin/books/:id, as POST /api/books names them. */
const BOOK_FIELDS = [
  'title', 'author', 'type', 'isbn', 'synopsis', 'coverUrl', 'pageCount', 'publishedDate', 'publisher', 'language', 'genres',
] as const;

async function adminEditBook(req: VercelRequest, res: VercelResponse, sql: Sql, adminId: string, id: string) {
  const rows = await sql`
    SELECT b.id, b.title, b.author, b.type, b.isbn, b.synopsis, b.cover_url, b.page_count,
           to_char(b.published_date, 'YYYY-MM-DD') AS published_date, b.publisher, b.language,
           COALESCE(json_agg(g.slug ORDER BY g.slug) FILTER (WHERE g.id IS NOT NULL), '[]') AS genres
    FROM books b LEFT JOIN book_genres bg ON bg.book_id = b.id LEFT JOIN genres g ON g.id = bg.genre_id
    WHERE b.id = ${id} GROUP BY b.id`;
  if (rows.length === 0) return res.status(404).json({ error: 'Book not found' });
  const r = rows[0];
  const genreSlugs = (r.genres ?? []).map((g: unknown) => (typeof g === 'string' ? g : (g as { slug: string }).slug));
  const before: Record<string, unknown> = {
    title: r.title, author: r.author, type: r.type, isbn: r.isbn, synopsis: r.synopsis, coverUrl: r.cover_url,
    pageCount: r.page_count, publishedDate: r.published_date, publisher: r.publisher, language: r.language, genres: genreSlugs,
  };
  const body = req.body ?? {};
  const merged: Record<string, unknown> = { ...before };
  for (const f of BOOK_FIELDS) if (f in body) merged[f] = body[f];
  const book = parseNewBook(merged);
  if (typeof book === 'string') {
    // A cover uploaded for this refused edit would be left unused in Blob.
    if (body.coverUrl !== before.coverUrl) await deleteUploadedImages([body.coverUrl], 'book-cover');
    return res.status(400).json({ error: book });
  }
  const after: Record<string, unknown> = { ...book };
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const fields = BOOK_FIELDS.filter((f) =>
    f === 'genres' ? !same([...book.genres].sort(), [...genreSlugs].sort()) : !same(after[f], before[f]));
  if (fields.length === 0) return res.status(200).json(await bookDetail(sql, id));
  const refuse = async (status: number, error: string) => {
    // A cover uploaded for this edit and not kept is removed again.
    if (book.coverUrl !== before.coverUrl) await deleteUploadedImages([book.coverUrl], 'book-cover');
    return res.status(status).json({ error });
  };
  if (book.isbn && fields.includes('isbn')) {
    const taken = await sql`SELECT id FROM books WHERE isbn = ${book.isbn} AND id <> ${id} LIMIT 1`;
    if (taken.length) return refuse(409, 'Another book has that ISBN');
  }
  const queries = [
    sql`UPDATE books SET title = ${book.title}, author = ${book.author}, type = ${book.type}, isbn = ${book.isbn},
               synopsis = ${book.synopsis}, cover_url = ${book.coverUrl}, page_count = ${book.pageCount},
               published_date = ${book.publishedDate}, publisher = ${book.publisher}, language = ${book.language}
        WHERE id = ${id}`,
  ];
  if (fields.includes('genres')) {
    queries.push(sql`DELETE FROM book_genres WHERE book_id = ${id}`);
    queries.push(sql`INSERT INTO book_genres (book_id, genre_id) SELECT ${id}, g.id FROM genres g WHERE g.slug = ANY(${book.genres}::text[])`);
  }
  queries.push(logAction(sql, adminId, 'edit_book', 'book', id, { title: book.title, fields }));
  try {
    await sql.transaction(queries);
  } catch (err: any) {
    // Someone gave that ISBN to another book between the check and the update.
    if (err?.code === '23505') return refuse(409, 'Another book has that ISBN');
    throw err;
  }
  if (fields.includes('coverUrl')) await deleteUploadedImages([before.coverUrl], 'book-cover');
  return res.status(200).json(await bookDetail(sql, id));
}

async function adminListActions(req: VercelRequest, res: VercelResponse, sql: Sql) {
  const { limit, offset } = adminPage(req);
  const [items, countRows] = await Promise.all([
    sql`SELECT a.id, a.action, a.target_type, a.target_id, a.details, a.created_at, u.id AS user_id, u.username, u.display_name
        FROM admin_actions a LEFT JOIN users u ON u.id = a.admin_id
        ORDER BY a.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
    sql`SELECT COUNT(*)::int AS total FROM admin_actions`,
  ]);
  return res.status(200).json({
    items: items.map((r) => ({
      id: r.id, action: r.action, targetType: r.target_type, targetId: r.target_id, details: r.details ?? {},
      createdAt: r.created_at, admin: adminUser(r),
    })),
    total: countRows[0]?.total ?? 0, limit, offset,
  });
}
