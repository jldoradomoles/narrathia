# Admin Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Users with `users.role = 'admin'` moderate forum/club content and community challenges, ban users in read-only mode, and fix incomplete catalogue books from a panel inside the app.

**Architecture:** New `/api/admin/...` branch in `api/router.ts` behind a `requireAdmin` helper; every write logs to `admin_actions` in the same transaction. A `bannedCaller` check returns 403 `{ error: 'banned' }` on the public-writing endpoints. App screens live under `app/(tabs)/perfil/admin/`, fed by hooks in `src/api/admin.ts`.

**Tech Stack:** Expo SDK 58 / expo-router, React Native, Vercel function with `@neondatabase/serverless`, Jest + jest-expo.

**Spec:** `specs/14-panel-de-administracion.md`

## Global Constraints

- UI copy in Spanish; code, file names, commits in English. Texts ≥ 10 px; tokens from `@/theme`; pieces from `src/components/ui.tsx`.
- New endpoints only inside `api/router.ts`. No `Cache-Control` on admin endpoints.
- Migration `db/migrations/008-admin.sql` is re-runnable (`IF NOT EXISTS`) and mirrored in `db/schema.sql`.
- Banned → HTTP 403 body `{ error: 'banned' }` exactly.
- Admin not admin → 403 `{ error: 'Forbidden: admin role required' }`; no session → 401.
- Every admin mutation calls `markDataChanged()` in the app.
- Tests: `await` on `render`/`fireEvent`; screen tests stub `global.fetch` and restore it.
- Before finishing: `npm test`, `npx tsc --noEmit`, `npx expo export --platform android|ios --output-dir <temp outside repo>`.

## Review Focus

- An admin banning or editing themselves / another admin → 400 (self) / 403 (other admin), no log row. (Task 3 tests.)
- PATCH a book with an ISBN another book has → 409, nothing changed. (Task 4 test.)
- Replacing an uploaded `book-cover/` cover deletes the old blob; replacing an external URL does not. (Task 4 test.)
- Deleting a system challenge via admin → 403. (Task 2 test.)
- A banned user submitting the forum composer sees «Tu cuenta está en modo solo lectura», not the generic error. (Task 5 test.)

---

### Task 1: Migration, `me` fields and read-only ban guard

**Files:**
- Create: `db/migrations/008-admin.sql`
- Modify: `db/schema.sql`, `db/migrations/README.md`, `api/router.ts`
- Test: `src/__tests__/api-admin.test.ts` (new; copy the `mockSql`/`call` harness from `api-forum.test.ts`)

**Interfaces:**
- Produces (router.ts): `async function bannedCaller(sql, clerkId: string): Promise<boolean>` (`SELECT banned_at IS NOT NULL AS banned FROM users WHERE clerk_id = …`); `GET /api/users/me` adds `role: 'user' | 'admin'`, `bannedAt: string | null`, `banReason: string | null`.

- [ ] **Step 1: Failing tests** — `describe('read-only ban')`: answer `/banned_at IS NOT NULL AS banned/` with `[{ banned: true }]`; for each of `POST posts`, `PATCH posts/p1`, `POST posts/p1/comments`, `POST clubs`, `PATCH clubs/c1`, `POST challenge-board`, `POST books`, `POST books/b1/isbn`, `POST uploads` (with a valid body), expect `statusCode 403` and `body { error: 'banned' }`, and that no `INSERT`/`UPDATE` call was made. One more: `GET users/me` returns `bannedAt` and `banReason` from the row.
- [ ] **Step 2: Run** `npx jest api-admin` → FAIL.
- [ ] **Step 3: Implement** — migration (`users.banned_at TIMESTAMPTZ`, `users.ban_reason TEXT`, table `admin_actions` as in spec with index `admin_actions_created_at_idx (created_at DESC)`); same in `schema.sql`; `loadMe` selects `banned_at, ban_reason`; call `bannedCaller` right after `requireAuth` in the nine handlers above (for `PATCH posts/:id` and `PATCH clubs/:id`, only on PATCH).
- [ ] **Step 4: Run** `npx jest api-admin api-forum api-clubs api-books-create api-uploads api-challenges` → PASS.
- [ ] **Step 5: README row** for `008-admin.sql` (`dev`/`main`: «Pendiente»). Commit `Add the read-only ban and the admin tables`.

### Task 2: Admin API — helper, content and challenges

**Files:** Modify `api/router.ts`; Test `src/__tests__/api-admin.test.ts`

**Interfaces:**
- Produces: `async function requireAdmin(req, res, sql): Promise<string | null>` (admin's `users.id`, or `null` after answering 401/403); `function logAction(sql, adminId, action, targetType, targetId, details)` returning the `INSERT INTO admin_actions` query (to put inside `sql.transaction([...])`).
- Routes: `admin/posts`, `admin/posts/:id`, `admin/comments`, `admin/comments/:id`, `admin/challenges`, `admin/challenges/:id` (spec table).
- JSON items: post `{ id, title, content, createdAt, imageUrl, commentCount, club: { id, name } | null, user: { id, username, displayName } }`; comment `{ id, content, createdAt, post: { id, title, excerpt }, user }`; challenge `{ id, title, description, createdAt, startsOn, endsOn, completedCount, imageUrl, creator: { id, username, displayName } | null }`. Lists answer `{ items, total, limit, offset }` (limit default 20, max 50).

- [ ] **Step 1: Failing tests** — non-admin (`role: 'user'`) → 403 on `GET admin/posts`; signed out → 401; `GET admin/posts?q=x` passes `%x%` to the query; `DELETE admin/posts/p1` → 204, runs `DELETE FROM posts` and `INSERT INTO admin_actions` with `delete_post` in one `transaction` call and calls `del` for an uploaded `post/` image (mock `@vercel/blob` as in `api-images.test.ts`); unknown post → 404; `DELETE admin/comments/c1` logs `delete_comment`; `DELETE admin/challenges/ch1` where `is_system = true` → 403; a community one → 204 logging `delete_challenge`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** handlers and router entries (`s0 === 'admin'` in the `len === 2` and `len === 3` blocks). `details`: `{ title, excerpt: content.slice(0, 120), author: username }`.
- [ ] **Step 4: Run** `npx jest api-admin` → PASS. **Step 5: Commit** `Add admin endpoints for posts, comments and challenges`.

### Task 3: Admin API — users and bans

**Files:** Modify `api/router.ts`; Test `src/__tests__/api-admin.test.ts`

**Interfaces:**
- Routes: `admin/users`, `admin/users/:id`, `admin/users/:id/ban` (PUT/DELETE).
- JSON: list item `{ id, username, displayName, avatarUrl, role, bannedAt, createdAt }`; detail adds `banReason`, `counts: { posts, comments, booksRead, clubs, challenges }`.

- [ ] **Step 1: Failing tests** — `GET admin/users?banned=1` filters `banned_at IS NOT NULL`; `PUT admin/users/u2/ban { reason: 'spam' }` → 200 with `bannedAt`, logs `ban_user` with `{ reason }`; reason > 300 chars → 400; target is the caller → 400; target is admin → 403; unknown → 404; `DELETE admin/users/u2/ban` → 200 `bannedAt: null`, logs `unban_user`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `Add admin endpoints to find and ban users`.

### Task 4: Admin API — books and action history

**Files:** Modify `api/router.ts`; Test `src/__tests__/api-admin.test.ts`

**Interfaces:**
- Routes: `admin/books` (GET), `admin/books/:id` (PATCH), `admin/actions` (GET).
- `BOOK_GAPS = ['cover', 'pages', 'synopsis', 'publisher', 'genres', 'isbn'] as const`; list item = book summary `{ id, title, author, type, isbn, coverUrl, pageCount, publisher, synopsis, publishedDate, language, genres: {slug,name}[], missing: BookGap[] }`. `missing=any` = at least one gap.
- PATCH: build the current book as a `POST /api/books` body, overlay the request's fields, run `parseNewBook`; 400 on its message. ISBN taken by another book → 409. One transaction: `UPDATE books`, replace `book_genres` when `genres` sent, `logAction('edit_book', { fields: <changed keys> })`. Then `deleteUploadedImages([oldCover], 'book-cover')` if the cover changed. Answer the same shape as `GET /api/books/:id`.
- Actions item: `{ id, action, targetType, targetId, details, createdAt, admin: { id, username, displayName } | null }`.

- [ ] **Step 1: Failing tests** — `GET admin/books?missing=cover` filters `cover_url IS NULL`; invalid `missing` → 400; PATCH `{ pageCount: 320 }` → 200 updating only that, logs `edit_book` with `fields: ['pageCount']`; `{ isbn: '9788420412146' }` owned by another → 409 and no UPDATE; changing an uploaded `book-cover/` cover deletes the old blob, an `https://covers.openlibrary.org/...` old one is not deleted; `{ pageCount: -1 }` → 400; `GET admin/actions` maps rows.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `Add admin endpoints to edit books and read the action log`.

### Task 5: App — hooks, profile entry, ban notice, panel menu and history

**Files:**
- Create: `src/api/admin.ts`, `src/components/AdminGate.tsx`, `app/(tabs)/perfil/admin/index.tsx`, `app/(tabs)/perfil/admin/historial.tsx`
- Modify: `src/api/me.ts`, `src/api/client.ts`, `app/(tabs)/perfil/index.tsx`, the `Composer`'s error handling in `src/components/forum.tsx`/`ForumFeed.tsx`, `ClubForm`, `retos/nuevo`, `inicio/nuevo-libro`
- Test: `src/__tests__/admin.test.tsx`

**Interfaces:**
- `Me` gains `role: 'user' | 'admin'`, `bannedAt: string | null`, `banReason: string | null` (default `'user'`/`null` when an older API omits them).
- `client.ts`: `ApiError` gains optional `code?: string` read from the JSON body `error` on 403; `export const BANNED_MESSAGE = 'Tu cuenta está en modo solo lectura'`; `export function isBanned(err: unknown): boolean`.
- `admin.ts`: `useAdminList<T>(path: string)` → `{ state, items: T[], hasMore, loadMore, reload }` (pages of 20 via `useApiLoad`), typed wrappers `useAdminPosts(q)`, `useAdminComments(q)`, `useAdminChallenges(q)`, `useAdminUsers(q, bannedOnly)`, `useAdminBooks(missing: BookGap | 'any', q)`, `useAdminActions()`, `useAdminUser(id)`; `useAdminActionsApi()` → `{ deletePost(id), deleteComment(id), deleteChallenge(id), ban(id, reason?), unban(id), editBook(id, patch) }`, each calling `markDataChanged()`. Types mirror Tasks 2–4 JSON.
- `AdminGate({ children })`: renders children only if `useMe().data.role === 'admin'`, else «No tienes acceso a esta sección».
- Spanish labels of actions for history: `delete_post` «Borró un mensaje», `delete_comment` «Borró un comentario», `delete_challenge` «Borró un reto», `ban_user` «Baneó a un usuario», `unban_user` «Quitó el baneo», `edit_book` «Editó un libro».

- [ ] **Step 1: Failing tests** — profile with `role: 'admin'` shows «Panel de administración» and pressing it shows the menu entries «Mensajes y comentarios», «Retos de la comunidad», «Usuarios», «Libros», «Historial»; `role: 'user'` hides it and `/perfil/admin` shows «No tienes acceso a esta sección»; `bannedAt` set shows the ban notice with the reason in Perfil; forum composer answered `403 { error: 'banned' }` shows «Tu cuenta está en modo solo lectura»; history lists «Editó un libro».
- [ ] **Step 2: Run** `npx jest admin.test` → FAIL.
- [ ] **Step 3: Implement.** Start `npx expo start` briefly if `tsc` rejects the new routes.
- [ ] **Step 4: Run** `npx jest admin.test forum edit-profile` → PASS. **Step 5: Commit** `Show the admin panel to admins and the read-only notice to banned users`.

### Task 6: App — content and challenges moderation

**Files:** Create `app/(tabs)/perfil/admin/contenido.tsx`, `app/(tabs)/perfil/admin/retos.tsx`; Test `src/__tests__/admin.test.tsx`

**Interfaces:** Consumes `useAdminPosts`, `useAdminComments`, `useAdminChallenges`, `useAdminActionsApi`, `AdminGate`, `confirmAction` (`src/lib/confirm.ts`).

- [ ] **Step 1: Failing tests** — contenido shows a post, pressing «Borrar» and confirming (mock `confirmAction` → `true`) sends `DELETE /api/admin/posts/p1` and removes it from the list; selector «Comentarios» lists comments; retos lists a challenge and «Borrar» sends `DELETE /api/admin/challenges/ch1`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (search box debounced 300 ms; «Cargar más» when `hasMore`). **Step 4: Run** → PASS. **Step 5: Commit** `Let admins delete posts, comments and community challenges`.

### Task 7: App — users and bans

**Files:** Create `app/(tabs)/perfil/admin/usuarios/index.tsx`, `app/(tabs)/perfil/admin/usuarios/[id].tsx`; Test `src/__tests__/admin.test.tsx`

- [ ] **Step 1: Failing tests** — list shows `@lector` with a «Baneado» tag when `bannedAt`; chip «Solo baneados» adds `banned=1`; detail shows counts; «Banear» with motivo «spam» sends `PUT /api/admin/users/u2/ban { reason: 'spam' }` and then shows «Quitar baneo»; the detail of an admin shows no ban button.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `Let admins find users and ban them in read-only mode`.

### Task 8: App — books

**Files:** Create `app/(tabs)/perfil/admin/libros/index.tsx`, `app/(tabs)/perfil/admin/libros/[id].tsx`; Test `src/__tests__/admin.test.tsx` (mock `@/lib/imagePicker` as in `own-images.test.tsx`)

**Interfaces:** Consumes `useAdminBooks`, `useAdminActionsApi().editBook`, `useBook(id)`, `useGenres()`, `ImagePickerButton kind="book-cover"`, `useUploadImage()`.

- [ ] **Step 1: Failing tests** — chips «Todo», «Sin portada», «Sin páginas», «Sin sinopsis», «Sin editorial», «Sin género», «Sin ISBN»; «Sin portada» requests `missing=cover`; each row shows what is missing («Falta: portada, páginas»); edit screen changing «Páginas» to 320 and «Guardar» sends `PATCH /api/admin/books/b1 { pageCount: 320 }` (only changed fields); picking a cover uploads it then sends `coverUrl`; 409 shows «Ese ISBN ya lo tiene otro libro».
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `Let admins complete and edit catalogue books`.

### Task 9: Docs and full verification

**Files:** Modify `CLAUDE.md` (Datos + Backend: admin panel paragraph), `specs/14-panel-de-administracion.md` (Estado: implementado; migración pendiente en `dev` y `main`).

- [ ] **Step 1:** `npm test` → all pass.
- [ ] **Step 2:** `npx tsc --noEmit` → no errors.
- [ ] **Step 3:** `npx expo export --platform android --output-dir <scratchpad>/export-android` and `--platform ios` → both finish.
- [ ] **Step 4:** Commit `Document the admin panel`.
