# Diario lector con datos reales — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** «Mi diario lector» shows the user's real monthly figures (books, pages, reading days, each with a running total) and their reviews of the month, with working month arrows.

**Architecture:** One new API route `GET /api/diary/summary?month=YYYY-MM` in `api/router.ts` computes everything in SQL. The app reads it with `useDiaryMonth(month)` (`src/api/diary.ts`) and the screen keeps the selected month in state. Month helpers live in `src/lib/diaryMonth.ts`.

**Tech Stack:** Expo SDK 58, expo-router, Jest + jest-expo, Vercel function with `@neondatabase/serverless`.

**Spec:** `docs/superpowers/specs/2026-12-15-diario-lector-design.md`

## Global Constraints

- UI copy in Spanish; code, file names and commits in English.
- Use theme tokens (`Colors`, `Fonts`, `Radius`, `Shadows`), text ≥ 10 px, font weight via `Fonts.*` families.
- No migration: only existing columns (`user_books`, `books.page_count`, `reviews`).
- New endpoint goes in `api/router.ts`; it depends on the user, so **no** `Cache-Control`.
- Done = `npm test`, `npx tsc --noEmit`, `npx expo export --platform android` and `--platform ios` (output outside the repo) all pass.

## Review Focus

1. `month` like `2026-13`, `2026-1`, `abc` or missing → 400, not a SQL error (Task 1 test).
2. On the current month «Mes siguiente» is disabled and pressing it does not change the month (Task 3 test).
3. Year boundaries: going back from `2027-01` gives `2026-12`; forward from `2026-12` gives `2027-01` (Task 2 test).
4. A review without text shows only the stars; a month without reviews shows «Este mes no hay opiniones.» (Task 3 test).
5. SQL answering `null` sums (no finished books) → figures are `0`, not `null` (Task 1 test).

---

### Task 1: `GET /api/diary/summary`

**Files:**
- Modify: `api/router.ts` (dispatch in `len === 2` before the generic `diary/:id` line; new `handleDiarySummary`)
- Test: `src/__tests__/api-diary.test.ts` (copy the neon/requireAuth mock and `call` helper from `api-clubs.test.ts`)

**Interfaces:**
- Produces: JSON `{ month: string; books: {month:number,total:number}; pages: {...}; days: {...}; reviews: { id: string; rating: number; body: string | null; date: string /* YYYY-MM-DD */; book: { id: string; title: string; author: string; coverUrl: string | null } }[] }`.

- [ ] **Step 1: Write failing tests**
  - `rejects a missing or invalid month` — for `undefined`, `'2026-13'`, `'2026-1'`, `'abc'`: status 400.
  - `rejects other methods` — POST → 405.
  - `answers the month figures and reviews` — answers `[/AS books_month/, () => [{ books_month: 3, books_total: 14, pages_month: 842, pages_total: 4120, days_month: 20, days_total: 133 }]]`, `[/FROM reviews r/, () => [{ id: 'r1', rating: 4, body: 'Muy bueno', day: '2026-11-20', book_id: 'b1', title: 'Ficciones', author: 'Borges', cover_url: null }]]`; expect 200 and the exact JSON above with `month: '2026-11'`, `date: '2026-11-20'`.
  - `answers zeros when there is nothing` — stats row all `null`, no reviews → every figure `0`, `reviews: []`.
  - `passes the month bounds to SQL` — some sent call's values contain `'2026-11-01'`.
- [ ] **Step 2: Run** `npx jest api-diary` — expect FAIL (404/route missing).
- [ ] **Step 3: Implement** `handleDiarySummary(req, res)`: GET only, `requireAuth`, validate `/^\d{4}-(0[1-9]|1[0-2])$/`, resolve user id (401 if missing). Two queries in `Promise.all`, with `${start}::date` = first day and `end` = `(start + interval '1 month - 1 day')`:
  - Stats (one row, `COALESCE(…, 0)::int` everywhere): books/pages over `user_books ub JOIN books b` where `status='finished' AND end_date IS NOT NULL`, `FILTER (WHERE end_date >= start)` for month and `end_date <= end` for total. Days: CTE of `generate_series(ub.start_date, CASE WHEN status='finished' THEN end_date ELSE CURRENT_DATE END, '1 day')::date AS d` for rows with `start_date IS NOT NULL` and (`status='finished' AND end_date IS NOT NULL` or `status='reading'`); `COUNT(DISTINCT d) FILTER (WHERE d BETWEEN start AND LEAST(end, CURRENT_DATE))` and `… (WHERE d <= LEAST(end, CURRENT_DATE))`.
  - Reviews: `FROM reviews r JOIN books b … LEFT JOIN user_books ub ON (same user & book)`, `day = COALESCE(ub.end_date, r.updated_at::date)` within `[start, end]`, `ORDER BY day DESC, r.updated_at DESC`, `to_char(day,'YYYY-MM-DD') AS day`.
- [ ] **Step 4: Run** `npx jest api-diary` — PASS.
- [ ] **Step 5: Commit** `Add the reading diary month summary endpoint`.

### Task 2: month helpers and `useDiaryMonth`

**Files:**
- Create: `src/lib/diaryMonth.ts`, `src/api/diary.ts`
- Test: `src/__tests__/diaryMonth.test.ts`

**Interfaces:**
- Produces: `currentMonthKey(now?: Date): string` ('YYYY-MM', local); `shiftMonth(key: string, delta: number): string`; `formatDiaryMonth(key: string): string` («Noviembre 2026», reuse `formatClubMonth` and capitalise); `formatShortDay(day: string): string` («20 nov», «5 dic»: day without zero + first three letters of the month).
- Produces: `type DiaryMonth` (the Task 1 JSON) and `useDiaryMonth(month: string)` = `useApiGet<DiaryMonth>(\`/api/diary/summary?month=${month}\`)`.

- [ ] **Step 1: Failing tests:** `currentMonthKey(new Date(2026, 11, 15)) === '2026-12'`; `shiftMonth('2027-01', -1) === '2026-12'`; `shiftMonth('2026-12', 1) === '2027-01'`; `formatDiaryMonth('2026-11') === 'Noviembre 2026'`; `formatShortDay('2026-11-05') === '5 nov'`.
- [ ] **Step 2: Run** `npx jest diaryMonth` — FAIL.
- [ ] **Step 3: Implement** both files.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `Add diary month helpers and data hook`.

### Task 3: the screen

**Files:**
- Modify: `app/(tabs)/inicio/diario.tsx`, `src/data/sample.ts` (remove `DIARY`), `src/__tests__/screens.test.tsx` (replace the diary test)
- Create: `src/__tests__/diary.test.tsx`
- Check: `src/__tests__/navigation.test.tsx` still passes (it opens `/inicio/diario` without a fake fetch; the screen must render its title in the error state).

**Interfaces:**
- Consumes: Task 2 helpers and `useDiaryMonth`; `useRefreshOnFocus`, `Cover`, `coverColors` (`@/api/books`), `Stars`, `SectionTitle`, `Card`, `ScreenHeader`.

- [ ] **Step 1: Failing tests** (`diary.test.tsx`, fake `global.fetch` by URL, `jest.useFakeTimers({ now: new Date(2026, 11, 15) })` or `jest.setSystemTime` with `doNotFake` enough for renderRouter — if timers interfere, pass the date via `Date` mock only):
  - `shows the current month with figures and totals` — fetch for `month=2026-12` returns figures 2/14, 512/4120, 9/133 and one review (`Ficciones`, body `Laberintos`, rating 5, date `2026-12-03`): sees `Diciembre 2026`, `512`, `4120 en total`, `días\nleyendo` label, `Opiniones del mes`, `Ficciones`, `Laberintos`, `3 dic`; no «Nueva entrada» button, no «Ver todas».
  - `next month is disabled on the current month` — «Mes siguiente» has `accessibilityState.disabled === true`; pressing it keeps `Diciembre 2026` and fetch was not called with `2027-01`.
  - `previous month loads November` — press «Mes anterior» → fetch called with `month=2026-11`, shows `Noviembre 2026`.
  - `empty month` — no reviews → `Este mes no hay opiniones.`; review with `body: null` shows its title but no body text.
  - `error and retry` — first fetch 500 → `No se pudo cargar tu diario`; press `Reintentar` → figures appear.
  - Pressing a review navigates to `/biblioteca/b1`.
- [ ] **Step 2: Run** `npx jest diary.test` — FAIL.
- [ ] **Step 3: Implement** the screen per the spec (keep current layout/styles; stat card: big value, label, then `«N en total»` in `Fonts.sans` 10.5 px `Colors.textSecondary`; month title and arrows always visible; loading = `ActivityIndicator` inside the card; arrows `disabled` + opacity 0.4 when disabled). Remove `DIARY` from `sample.ts`, update `screens.test.tsx` to just check the title renders.
- [ ] **Step 4: Run** `npm test` — all PASS.
- [ ] **Step 5: Commit** `Show the user's real reading diary by month`.

### Task 4: docs and full verification

- [ ] Update `CLAUDE.md` «Datos» (Diario reads `useDiaryMonth` / `GET /api/diary/summary`, rules in one line) and «Backend».
- [ ] Run `npx tsc --noEmit`, `npx expo export --platform android --output-dir <tmp>`, same for `ios` — all succeed.
- [ ] Commit `Document the reading diary`.
