# Comunidad: foro y clubs de lectura — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the «El Foro» tab into «Comunidad», with a Foro | Clubs switch, club pages with their own message wall, club creation, and club privacy enforced in the API.

**Architecture:** The API (`api/router.ts`) gains club visibility checks on every post read/write path, richer club listings (`isMember`, `currentBook`, `mine` filter) and a rate-limited, validated club creation. The app moves the current forum screen body into a reusable `ForumFeed` (global or per club), adds `src/api/clubs.ts` hooks, and adds `ClubList`, `comunidad/nuevo-club` and `comunidad/club/[id]`.

**Tech Stack:** Expo SDK 58, expo-router (`js-tabs`), React Native, Jest + jest-expo + `expo-router/testing-library`, Vercel function with `@neondatabase/serverless`.

**Spec:** `docs/superpowers/specs/2026-12-15-comunidad-clubs-design.md`

## Global Constraints

- All UI copy in Spanish; code, file names and commit messages in English.
- Use `@/theme` tokens (`Colors`, `Fonts`, `Spacing`, `Radius`, `Shadows`); no loose colors; text ≥ 10 px; weight via font family, never `fontWeight`.
- Reuse `src/components/ui.tsx` pieces (`Card`, `Chip`, `Cover`, `BackButton`…), `Screen`, `Icon`, and `Composer`/`PostCard` from `src/components/forum.tsx`.
- API: new behavior goes in `api/router.ts` only; no migration (tables already exist).
- Any app action that changes data calls `markDataChanged()`.
- Testing Library v14: always `await` `render`/`fireEvent`. Screen tests replace `global.fetch` and restore it.
- Write the failing test first for every behavior change.
- Done means: `npm test`, `npx tsc --noEmit`, and `npx expo export --platform android|ios --output-dir <temp dir outside repo>` all pass.

## Review Focus

1. **A non-member reads a private club's post by id** (`GET /api/posts/:id`, its comments, likes) → 404, as if it did not exist. Tests in Task 1.
2. **`GET /api/posts` with no parameters** → only global posts, never club posts. Test in Task 1.
3. **Club name of only spaces, or too long** → 400; the form keeps the button disabled while the trimmed name is empty. Tests in Tasks 2 and 5.
4. **Pressing «Unirme» on a club already joined elsewhere (409)** → the page treats it as joined, not as an error. Test in Task 6.
5. **Opening Comunidad from Inicio's «Club de lectura» while the tab is already showing Foro** → the Clubs section shows (the `seccion` param wins over the remembered state). Test in Task 4.

---

### Task 1: API — club privacy on posts

**Files:**
- Modify: `api/router.ts` (`handlePosts`, `handlePostsId`, `handlePostsIdLike`, `handlePostsIdComments`)
- Test: `src/__tests__/api-forum.test.ts`

**Interfaces:**
- Produces: `async function canSeeClub(sql: NeonQueryFunction<false, false>, clubId: string, clerkId: string | null): Promise<boolean>` in `api/router.ts` — true when the club exists and is public, or the viewer (by Clerk id) is a member. One query: `SELECT c.is_public, EXISTS (SELECT 1 FROM club_members cm JOIN users u ON u.id = cm.user_id WHERE cm.club_id = c.id AND u.clerk_id = $clerkId) AS is_member FROM clubs c WHERE c.id = $clubId`.
- `GET /api/posts`: without `clubId` → `WHERE p.club_id IS NULL`; `scope` is ignored. With `clubId` → 404 `{ error: 'Club not found' }` when `!canSeeClub`.

- [ ] **Step 1: Write the failing tests** (in `api-forum.test.ts`, new `describe('club privacy')`)

```ts
const PRIVATE_CLUB = [/FROM clubs c WHERE c.id/, () => [{ is_public: false, is_member: false }]] as const;
it('lists only global posts when no club is asked for', async () => {
  answers = [[/COUNT/, () => [{ total: 0 }]]];
  await call('GET', 'posts');
  expect(sent(/FROM posts p JOIN users u/)[0].text).toMatch(/club_id IS NULL/);
});
it('hides the posts of a private club from non-members', async () => {
  answers = [PRIVATE_CLUB as never];
  expect((await call('GET', 'posts', { query: { clubId: 'cl1' } })).statusCode).toBe(404);
});
it('hides one post of a private club, its comments and its like from non-members', async () => {
  answers = [[/FROM posts p JOIN users u/, () => [{ ...POST_ROW, club_id: 'cl1' }]],
             [/SELECT id, club_id FROM posts/, () => [{ id: 'p1', club_id: 'cl1' }]], PRIVATE_CLUB as never];
  expect((await call('GET', 'posts/p1')).statusCode).toBe(404);
  expect((await call('GET', 'posts/p1/comments')).statusCode).toBe(404);
  expect((await call('POST', 'posts/p1/comments', { body: { content: 'hola' } })).statusCode).toBe(404);
  expect((await call('POST', 'posts/p1/like')).statusCode).toBe(404);
});
it('shows a public club’s posts to anyone', async () => {
  answers = [[/FROM clubs c WHERE c.id/, () => [{ is_public: true, is_member: false }]], [/COUNT/, () => [{ total: 0 }]]];
  expect((await call('GET', 'posts', { query: { clubId: 'cl1' }, signedIn: false })).statusCode).toBe(200);
});
```

Update the existing `GET /api/posts` tests that pass `scope: 'global'` only if they break (they should not).

- [ ] **Step 2: Run** `npx jest src/__tests__/api-forum.test.ts` — the four new tests FAIL.
- [ ] **Step 3: Implement** `canSeeClub` and use it: in `handlePosts` GET (replace the `scope` clause with `(${clubId}::text IS NULL AND p.club_id IS NULL) OR p.club_id = ${clubId}::uuid` in both statements); in `handlePostsId` GET when `post.club_id` is set; in `handlePostsIdLike` and `handlePostsIdComments` change the existence query to `SELECT id, club_id FROM posts WHERE id = …` and answer 404 `{ error: 'Post not found' }` when the club is not visible (use `viewerClerkId(req)` for GET, the authenticated `clerkId` for writes).
- [ ] **Step 4: Run** `npx jest src/__tests__/api-forum.test.ts` — all PASS.
- [ ] **Step 5: Commit** `git commit -m "Hide private club posts from non-members and keep the forum global"` (stage `api/router.ts` and the test).

---

### Task 2: API — club listings, detail and creation

**Files:**
- Modify: `api/router.ts` (`handleClubs`, `handleClubsId` GET), `api/_rateLimit.ts`
- Create: `src/__tests__/api-clubs.test.ts` (copy the mock-SQL harness — `mockSql`, `call`, `sent`, `fakeRes` — from `api-forum.test.ts`)

**Interfaces:**
- Consumes: `canSeeClub` (Task 1), `viewerClerkId`.
- Produces (JSON the app relies on):
  - `ClubJson = { id, name, description: string | null, coverUrl: string | null, isPublic: boolean, memberCount: number, isMember: boolean, currentBook: { id, title, author, coverUrl } | null, createdAt }`
  - `GET /api/clubs?mine=true|false&limit&offset` → `{ items: ClubJson[], total, limit, offset }`; only clubs that are public or where the viewer is a member; `mine` absent = all visible; signed out ⇒ `isMember: false`, and `mine=true` ⇒ empty list.
  - `GET /api/clubs/:id` → `ClubJson & { creatorId, myRole: 'admin' | 'member' | null, updatedAt }`; 404 when `!canSeeClub`.
  - `POST /api/clubs` → 201 with the same detail shape (`isMember: true`, `myRole: 'admin'`, `memberCount: 1`, `currentBook: null`).
  - `RATE_LIMITS['club-create'] = { max: 5, windowSeconds: 86400 }`; `MAX_CLUB_NAME = 80`, `MAX_CLUB_DESCRIPTION = 500`.

- [ ] **Step 1: Write the failing tests** in `api-clubs.test.ts`:
  - `'lists clubs with membership and current book'`: rows `{ id:'cl1', name:'Realismo mágico', description:null, cover_url:null, is_public:true, created_at:'…', member_count:3, is_member:true, current_book_id:'b1', current_book_title:'Cien años de soledad', current_book_author:'Gabriel García Márquez', current_book_cover_url:null }` → body item equals `{ …, memberCount: 3, isMember: true, currentBook: { id:'b1', title:'Cien años de soledad', author:'Gabriel García Márquez', coverUrl:null } }`; a row with `current_book_id: null` gives `currentBook: null`.
  - `'filters by mine'`: `call('GET','clubs',{query:{mine:'true'}})` sends a statement whose values include `true` for the mine filter; `mine:'false'` sends `false`.
  - `'shows a club with the viewer’s role'`: detail answers `myRole: 'admin'`, `isMember: true`, `memberCount`.
  - `'hides a private club from non-members'`: `canSeeClub` row `{ is_public:false, is_member:false }` → 404.
  - `'trims the name and rejects an empty or too long one'`: `{ name: '   ' }` → 400; `{ name: 'x'.repeat(81) }` → 400; `{ name: 'x', description: 'y'.repeat(501) }` → 400; `{ name: '  Lectores de Borges  ' }` → INSERT values contain `'Lectores de Borges'`, response 201 with `myRole: 'admin'`.
  - `'answers 429 past the daily limit of new clubs'`: `/api_rate_limits/` answers `[{ count: 6 }]` → 429.
- [ ] **Step 2: Run** `npx jest src/__tests__/api-clubs.test.ts` — FAIL.
- [ ] **Step 3: Implement.** List query: `LEFT JOIN LATERAL (SELECT b.id, b.title, b.author, b.cover_url FROM club_books cb JOIN books b ON b.id = cb.book_id WHERE cb.club_id = c.id AND cb.is_current ORDER BY cb.created_at DESC LIMIT 1)` for the current book; `is_member` via `EXISTS` on `club_members` joined to `users.clerk_id = viewer`; filter `(c.is_public OR is_member) AND (${mine}::boolean IS NULL OR is_member = ${mine})`; the count query uses the same filter. Creation: validate, `overRateLimit(sql, clerkId, 'club-create')`, then insert club and admin membership in one `sql.transaction`.
- [ ] **Step 4: Run** `npx jest src/__tests__/api-clubs.test.ts src/__tests__/api-forum.test.ts` — PASS.
- [ ] **Step 5: Commit** `"Add membership, current book and mine filter to clubs; validate and limit club creation"`.

---

### Task 3: App data — clubs hooks and club-aware forum hook

**Files:**
- Create: `src/api/clubs.ts`
- Modify: `src/api/forum.ts`
- Test: `src/__tests__/clubs-api.test.tsx` (hooks via `renderHook` from `@testing-library/react-native`, `global.fetch` mocked as in `forum.test.tsx`)

**Interfaces:**
- Produces in `src/api/clubs.ts`:
  - types `ClubBook = { id: string; title: string; author: string; coverUrl: string | null }`, `Club` (= `ClubJson` above, `currentBook: ClubBook | null`), `ClubDetail = Club & { creatorId: string; myRole: 'admin' | 'member' | null }`.
  - `useClubs(mine: boolean)` → `useApiGet<Page<Club>>('/api/clubs?mine=' + mine + '&limit=50')`.
  - `useClub(id: string)` → `useApiGet<ClubDetail>` result plus `join(): Promise<void>` (POST `/api/clubs/:id/members`; a 409 counts as success), `leave(userId: string): Promise<void>` (DELETE `/api/clubs/:id/members/:userId`), `busy: boolean`. Both call `markDataChanged()` and then `refresh()`.
  - `useCreateClub()` → `{ create(name: string, description: string): Promise<ClubDetail>; creating: boolean }` (POST `/api/clubs` with `{ name, description: description.trim() || null }`, then `markDataChanged()`).
  - `MAX_CLUB_NAME = 80`, `MAX_CLUB_DESCRIPTION = 500` (mirrors the API).
- Changes `useForum` to `useForum(filter: { category?: PostCategory | null; clubId?: string })`: with `clubId` the page path is `/api/posts?clubId=<id>&limit=…&offset=…` and `publish(content, category)` sends `{ content, category, clubId }`; without it, `/api/posts?…` with the optional `category` (drop `scope=global`). Update the one existing caller (`comunidad/index.tsx`) to `useForum({ category })`.

- [ ] **Step 1: Write the failing tests:** `'join treats an existing membership as joined'` (fetch answers 409 → `join()` resolves, then the detail is re-fetched); `'useForum asks for a club’s posts and publishes into it'` (first GET URL contains `/api/posts?clubId=cl1`; `publish('hola','varios')` sends body `{ content:'hola', category:'varios', clubId:'cl1' }`); `'useCreateClub sends a null description when empty'`.
- [ ] **Step 2: Run** `npx jest src/__tests__/clubs-api.test.tsx` — FAIL.
- [ ] **Step 3: Implement** as specified.
- [ ] **Step 4: Run** `npx jest src/__tests__/clubs-api.test.tsx src/__tests__/forum.test.tsx` and `npx tsc --noEmit` — PASS.
- [ ] **Step 5: Commit** `"Add clubs data hooks and let the forum hook load a club"`.

---

### Task 4: Comunidad tab with the Foro | Clubs switch

**Files:**
- Create: `src/components/ForumFeed.tsx`, `src/components/ClubList.tsx`
- Modify: `app/(tabs)/comunidad/index.tsx`, `src/components/TabBar.tsx`, `app/(tabs)/inicio/index.tsx`
- Test: `src/__tests__/clubs.test.tsx` (new), `src/__tests__/navigation.test.tsx`, `src/__tests__/forum.test.tsx`

**Interfaces:**
- Consumes: `useForum` (Task 3), `useClubs` (Task 3).
- Produces:
  - `ForumFeed({ header, clubId, canPost = true }: { header: ReactNode; clubId?: string; canPost?: boolean })` — the current forum screen body moved out of `comunidad/index.tsx` (list, composer, delete confirm, loading/error/empty states, `useRefreshOnFocus`). Category chips only when `clubId` is undefined; composer only when `canPost`. Empty state for a club: «Aún no hay mensajes en este club».
  - `ClubList({ header }: { header: ReactNode })` — a `ScrollView`/`FlatList` with sections «Mis clubs» (`useClubs(true)`) and «Descubrir clubs» (`useClubs(false)`); each `ClubCard` shows name, description (2 lines), «N miembros» («1 miembro»), and «Leyendo: <título>» when `currentBook`; pressing opens `/comunidad/club/[id]`. Empty «Mis clubs»: «Aún no estás en ningún club». Final button «Crear club» → `/comunidad/nuevo-club`.
  - `comunidad/index.tsx`: reads `seccion` with `useLocalSearchParams`; state `section: 'foro' | 'clubs'` synced whenever the param changes; renders a two-option switch («Foro», «Clubs»; `accessibilityRole="button"` with `accessibilityState={{ selected }}`, not `tab`) above the content, inside each list's header.
  - `TABS` label for `comunidad`: `'Comunidad'`.
  - Inicio `AREAS`: «Club de lectura» → `{ pathname: '/comunidad', params: { seccion: 'clubs' } }`, «Comunidad lectora» → `'/comunidad'`.

- [ ] **Step 1: Write the failing tests:**
  - `navigation.test.tsx`: tab labels `['Inicio', 'Retos', 'Comunidad', 'Perfil']`.
  - `clubs.test.tsx` (fetch mock answering `/api/clubs?mine=true` and `/api/clubs?mine=false`):
    - `'shows the forum by default and the clubs when switching'`: open `/comunidad` → «El Foro de Narrathia»; press «Clubs» → «Mis clubs», «Descubrir clubs», a club name, «3 miembros», «Leyendo: Cien años de soledad», «Crear club».
    - `'opens on the clubs from Inicio’s Club de lectura'`: open `/inicio`, press «Comunidad» tab (Foro shows), go back to Inicio tab, press «Club de lectura» → «Mis clubs» visible.
    - `'says so when the user is in no club'`.
    - `'opens a club page from its card'` → pathname `/comunidad/club/cl1`.
  - `forum.test.tsx` keeps passing unchanged (it opens `/comunidad`).
- [ ] **Step 2: Run** `npx jest src/__tests__/clubs.test.tsx src/__tests__/navigation.test.tsx` — FAIL.
- [ ] **Step 3: Implement** as specified (the «Club de lectura» card route can 404 until Task 6; the test only checks the pathname).
- [ ] **Step 4: Run** `npx jest` (whole suite) and `npx tsc --noEmit` — PASS. If `tsc` rejects new routes, run `npx expo start` briefly to regenerate `.expo/types/router.d.ts`.
- [ ] **Step 5: Commit** `"Rename the tab to Comunidad and add the Foro | Clubs switch with the club list"`.

---

### Task 5: Create a club

**Files:**
- Create: `app/(tabs)/comunidad/nuevo-club.tsx`
- Test: `src/__tests__/clubs.test.tsx`

**Interfaces:**
- Consumes: `useCreateClub`, `MAX_CLUB_NAME`, `MAX_CLUB_DESCRIPTION` (Task 3).
- Screen: header «Nuevo club» with `BackButton`; fields «Nombre del club» (`maxLength={MAX_CLUB_NAME}`) and «Descripción» (multiline, `maxLength={MAX_CLUB_DESCRIPTION}`); button «Crear club» disabled while the trimmed name is empty or `creating`. On success `router.replace({ pathname: '/comunidad/club/[id]', params: { id } })`. On failure: 429 → «Has creado demasiados clubs hoy. Vuelve a intentarlo mañana.»; other → «No se pudo crear el club. Inténtalo de nuevo.»

- [ ] **Step 1: Write the failing tests:** `'keeps Crear club disabled until there is a name'` (type `'   '` → button disabled); `'creates a club and opens it'` (POST body `{ name: 'Lectores de Borges', description: null }`, pathname becomes `/comunidad/club/cl9`); `'explains the daily limit'` (429 → the message above).
- [ ] **Step 2: Run** `npx jest src/__tests__/clubs.test.tsx -t "Crear club|creates a club|daily limit"` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the same tests — PASS.
- [ ] **Step 5: Commit** `"Add the new club screen"`.

---

### Task 6: Club page with its wall

**Files:**
- Create: `app/(tabs)/comunidad/club/[id].tsx`
- Test: `src/__tests__/clubs.test.tsx`

**Interfaces:**
- Consumes: `useClub` (Task 3), `useMe` (`src/api/me.ts`), `ForumFeed` (Task 4).
- Screen: `ForumFeed` with `clubId={id}`, `canPost={club.isMember}` and a header showing `BackButton`, club name (serif title), description, «N miembros», «Leyendo ahora» with `Cover` + title + author when `currentBook`. Not a member → button «Unirme» (calls `join`). Member → a quiet «Salir del club» link that asks `confirmAction({ title: '¿Salir de este club?', confirmText: 'Salir', cancelText: 'Cancelar' })` then `leave(me.id)`. Loading → `ActivityIndicator`; error 404 → «Este club no existe o es privado»; other error → «No se pudo cargar el club» with «Reintentar». Tapping a post opens `/comunidad/[id]` (already handled by `ForumFeed`).

- [ ] **Step 1: Write the failing tests:**
  - `'shows the club, its current book and its messages'` (name, «3 miembros», «Cien años de soledad», a post's text; first posts request contains `clubId=cl1`).
  - `'lets a non-member join, then write'`: no composer placeholder «Escribe un mensaje...» before; press «Unirme»; detail re-fetch answers `isMember: true` → composer visible.
  - `'treats an existing membership as joined'`: join answers 409 → no error text, composer visible after refresh.
  - `'publishes into the club'`: POST `/api/posts` body includes `clubId: 'cl1'` and no category chips are shown («Recomendaciones» absent).
  - `'says so when the club does not exist or is private'` (404).
- [ ] **Step 2: Run** `npx jest src/__tests__/clubs.test.tsx` — the new tests FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest` and `npx tsc --noEmit` — PASS.
- [ ] **Step 5: Commit** `"Add the club page with its message wall"`.

---

### Task 7: Docs and full verification

**Files:**
- Modify: `CLAUDE.md` (Estructura y rutas: fourth tab label «Comunidad»; Datos: the `comunidad` paragraph describes Foro | Clubs, `ForumFeed`, `ClubList`, `src/api/clubs.ts`, `comunidad/club/[id]`, `comunidad/nuevo-club`; Backend: `club-create` limit (5 per day) in «Límites de uso», posts of non-public clubs visible only to members, `GET /api/posts` without `clubId` is global only).

- [ ] **Step 1: Update `CLAUDE.md`** as listed.
- [ ] **Step 2: Run** `npm test` — all suites PASS.
- [ ] **Step 3: Run** `npx tsc --noEmit` — no output.
- [ ] **Step 4: Run** `npx expo export --platform android --output-dir <tmp>/narrathia-android` and the same for `ios` — both finish with «Exported».
- [ ] **Step 5: Commit** `"Document the Comunidad tab and clubs"`.
