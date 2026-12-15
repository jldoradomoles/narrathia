# Libro del club — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Club admins choose the club's current book from the catalogue; past books show as a history on the club page.

**Architecture:** A new admin-only `PUT /api/clubs/:id/current-book` closes the current entry and opens the new one in one transaction and answers with `clubDetail`. The app adds `useClubHistory`, `useSetClubBook`, the `comunidad/club/[id]/libro` screen and a history section on the club page.

**Tech Stack:** Expo SDK 58, expo-router, React Native, Jest + `expo-router/testing-library`, Vercel function with `@neondatabase/serverless`.

**Spec:** `docs/superpowers/specs/2026-12-15-libro-del-club-design.md`

## Global Constraints

- UI copy in Spanish exactly as in the spec; code and commits in English. Theme tokens only; text ≥ 10 px.
- Done means `npm test`, `npx tsc --noEmit`, both `npx expo export` pass.

## Review Focus

1. **Choosing the book that is already current** → no change, no new history entry. Test in Task 1.
2. **A member who is not admin calls PUT or POST books** → 403, nothing written. Test in Task 1.
3. **A non-existent `bookId`** → 404, the current book stays. Test in Task 1.
4. **Cancelling the confirmation** → nothing sent, still on the search screen. Test in Task 3.
5. **A club with no past books** → no «Libros leídos en el club» section. Test in Task 3.

---

### Task 1: API — set the current book, admin-only books

**Files:** modify `api/router.ts` (dispatch `clubs/:id/current-book`, new `handleClubsIdCurrentBook`, `handleClubsIdBooks` POST); test `src/__tests__/api-clubs.test.ts`.

**Interfaces — Produces:** `PUT /api/clubs/:id/current-book` as in the spec, answering `clubDetail(sql, id, clerkId)`. Admin check: caller is the creator or has `club_members.role = 'admin'` (same rule as `PATCH /api/clubs/:id`; extract `async function isClubAdmin(sql, club: { id, creator_id }, userId): Promise<boolean>` and use it in both).

- [ ] **Step 1: Failing tests** — `'sets the current book, closing the previous one'` (one `sql.transaction` call whose statements include `UPDATE club_books SET is_current = false` and `INSERT INTO club_books` with the book id; 200 with `currentBook`); `'leaves the club without book'` (`bookId: null` → UPDATE only, no INSERT); `'does nothing when the book is already the current one'` (no transaction); `'rejects non-admins, unknown books and bad bodies'` (403 / 404 / 400, no writes); `'only lets admins add books to the history'` (POST books as plain member → 403).
- [ ] **Step 2:** `npx jest src/__tests__/api-clubs.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same → PASS.
- [ ] **Step 5:** Commit `"Let club admins set the club's current book"`.

### Task 2: App data — history and setting the book

**Files:** modify `src/api/clubs.ts`; create `src/lib/clubDate.ts`; test `src/__tests__/clubs-api.test.tsx`.

**Interfaces — Produces:**
- `type ClubBookEntry = { id: string; isCurrent: boolean; startDate: string | null; endDate: string | null; createdAt: string; book: ClubBook }`.
- `useClubHistory(id)` → `useApiGet<Page<ClubBookEntry>>('/api/clubs/<id>/books?limit=50')` result plus `past: ClubBookEntry[]` (entries with `!isCurrent`, as the API orders them, newest first).
- `useSetClubBook(id)` → `{ setBook(bookId: string | null): Promise<ClubDetail>; saving: boolean }` (PUT `current-book`, `markDataChanged()`).
- `formatClubMonth(date: string | null): string` in `src/lib/clubDate.ts` → «noviembre 2026» from `'2026-11-01'` or an ISO timestamp, '' for null/invalid. Month names in Spanish, written out (no `Intl`).

- [ ] **Step 1: Failing tests** — `useSetClubBook` sends `PUT …/api/clubs/cl1/current-book` with `{ bookId: 'b2' }` and with `{ bookId: null }`; `useClubHistory` keeps only past entries; `formatClubMonth('2026-11-01')` = «noviembre 2026», `formatClubMonth('2026-01-15T10:00:00Z')` = «enero 2026», `formatClubMonth(null)` = ''.
- [ ] **Step 2–4:** run `npx jest src/__tests__/clubs-api.test.tsx` FAIL → implement → PASS.
- [ ] **Step 5:** Commit `"Add club book history and current book hooks"`.

### Task 3: Screens

**Files:** create `app/(tabs)/comunidad/club/[id]/libro.tsx`; modify `app/(tabs)/comunidad/club/[id]/index.tsx`; test `src/__tests__/clubs.test.tsx`.

**Interfaces — Consumes:** Task 2 hooks, `useBooks` (`src/api/books.ts`), `confirmAction`, `useClub`.
- Club page: admin sees «Cambiar libro» under the current book, or «Elegir libro» when there is none; both push `/comunidad/club/[id]/libro`. `useClubHistory(id)` with `useRefreshOnFocus`; section «Libros leídos en el club» (first 5 of `past`) with rows «<título>» + «<autor> · <mes>» opening `/biblioteca/[id]`; hidden when `past` is empty.
- `libro.tsx`: `ScreenHeader` «Libro del club»; search `TextInput` (`accessibilityLabel` «Buscar libro», placeholder «Título o autor», search on submit); results from `useBooks({ q: search || undefined, sort: search ? undefined : 'rating', limit: 20 })`, title «Mejor valorados» when there is no search; each result a button labelled with the title. Pressing → `confirmAction({ title: '¿Leer "<título>" en el club?', confirmText: 'Leer', cancelText: 'Cancelar' })` → `setBook(id)` → `router.back()`. When the club has a current book, «Dejar sin libro» (confirm «¿Dejar el club sin libro?», «Dejar», «Cancelar») → `setBook(null)` → back. Error: «No se pudo cambiar el libro. Inténtalo de nuevo.» Link «¿No lo encuentras? Añádelo al catálogo» → `/inicio/nuevo-libro`. Empty search: «No hay libros con esa búsqueda».

- [ ] **Step 1: Failing tests** — `'shows Elegir libro only to admins'`; `'chooses a book from the catalogue'` (search «dune» → GET `/api/books?q=dune…`; press «Dune» → confirm «Leer» → PUT body `{ bookId: 'b3' }`, back on `/comunidad/club/cl1`); `'does nothing when the choice is cancelled'`; `'leaves the club without book'`; `'shows the books the club has read'` (past entry → «Libros leídos en el club», «El túnel», «Ernesto Sabato · octubre 2026»; no section when none).
- [ ] **Step 2–4:** `npx jest src/__tests__/clubs.test.tsx` FAIL → implement → `npx jest` + `npx tsc --noEmit` PASS.
- [ ] **Step 5:** Commit `"Let club admins choose the club's book and show its history"`.

### Task 4: Docs and full verification

- [ ] Update `CLAUDE.md` (Datos: libro del club, historial, `libro.tsx`, hooks; Backend: `PUT /api/clubs/:id/current-book`, POST books admin-only).
- [ ] `npm test`, `npx tsc --noEmit`, both `npx expo export` outside the repo → pass.
- [ ] Commit `"Document the club's book"`.
