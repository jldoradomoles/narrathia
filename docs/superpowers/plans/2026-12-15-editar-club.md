# Editar club — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a club's admin (its creator) edit the club's name, description and emblem, and show emblems in club cards and pages.

**Architecture:** Emblems are the 8 existing genre illustrations (`GENRE_ART`), stored as `preset:<key>` in `clubs.cover_url`. The API validates them in `POST` and `PATCH /api/clubs/:id`; `PATCH` answers with the same detail as `GET` (shared `clubDetail` helper). The app adds `ClubEmblem`, `EmblemPicker`, `useEditClub` and the `comunidad/club/[id]/editar` screen.

**Tech Stack:** Expo SDK 58, expo-router, React Native, Jest + `expo-router/testing-library`, Vercel function with `@neondatabase/serverless`.

**Spec:** `docs/superpowers/specs/2026-12-15-editar-club-design.md`

## Global Constraints

- UI copy in Spanish; code and commits in English. Theme tokens only; text ≥ 10 px; fonts by family.
- Emblem keys, in this order: `novela-historica`, `fantasia`, `misterio`, `romantica`, `ciencia-ficcion`, `viajes`, `naturaleza`, `clasicos`.
- Name 1–80 chars after trim; description ≤ 500, empty → null (same rules as creation).
- Done means `npm test`, `npx tsc --noEmit`, both `npx expo export` pass.

## Review Focus

1. **Editing with no changes** → «Guardar cambios» stays disabled (no request). Test in Task 3.
2. **A member who is not admin opens `/comunidad/club/<id>/editar` by link** → the API answers 403; the screen shows «No se pudieron guardar los cambios» and nothing breaks. Test in Task 3.
3. **An unknown or remote `coverUrl` sent to the API** → 400. Test in Task 1.
4. **A club whose `cover_url` holds an unknown value** (old data) → the app shows the default users icon, not a broken image. Test in Task 2.
5. **Clearing the description** → saved as null and the page no longer shows the old one. Test in Task 3.

---

### Task 1: API — emblem validation and full PATCH

**Files:** Create `api/_clubEmblems.ts`; modify `api/router.ts` (`handleClubs` POST, `handleClubsId` GET/PATCH); test `src/__tests__/api-clubs.test.ts`.

**Interfaces — Produces:**
- `api/_clubEmblems.ts`: `CLUB_EMBLEM_KEYS` (the 8 keys above, `as const`) and `isValidClubCover(value: unknown): value is string | null` (null or `preset:<known key>`).
- `async function clubDetail(sql, id: string, viewer: string | null): Promise<Record<string, unknown> | null>` in `router.ts` — the existing GET detail query + JSON shape, reused by PATCH.
- `PATCH /api/clubs/:id` body `{ name?, description?, coverUrl? }`: only the given fields change; 400 on invalid ones; 200 with the detail JSON.

- [ ] **Step 1: Failing tests** — `'accepts a known emblem and rejects others on creation'` (`coverUrl: 'preset:fantasia'` → INSERT values contain it; `'preset:nope'`, `'https://x/y.png'` → 400); `'edits only the given fields and answers with the full club'` (admin caller; PATCH `{ description: '  ' , coverUrl: 'preset:misterio' }` → UPDATE values contain `null` and `'preset:misterio'`, body has `memberCount`, `myRole`); `'rejects an empty or too long name, a long description and an unknown emblem when editing'`; `'forbids editing to members who are not admins'` (403).
- [ ] **Step 2:** `npx jest src/__tests__/api-clubs.test.ts` → new tests FAIL.
- [ ] **Step 3:** Implement. PATCH keeps the `sql.unsafe` pattern for absent fields; validation shared with POST through one helper `clubFields(body, { partial: boolean })` returning `{ error } | { name?, description?, coverUrl? }`.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `"Validate club emblems and answer club edits with the full club"`.

### Task 2: App — emblems and the edit hook

**Files:** Create `src/lib/clubEmblems.ts`, `src/components/ClubEmblem.tsx`; modify `src/api/clubs.ts`, `src/components/ClubList.tsx`, `app/(tabs)/comunidad/club/[id].tsx` → move to `app/(tabs)/comunidad/club/[id]/index.tsx`; test `src/__tests__/clubs-api.test.tsx`, `src/__tests__/clubs.test.tsx`.

**Interfaces — Produces:**
- `src/lib/clubEmblems.ts`: `CLUB_EMBLEMS: readonly { key: string; label: string; icon: number; bg: string }[]` built from `GENRE_ART` in the key order above, with labels «Novela histórica», «Fantasía», «Misterio», «Romántica», «Ciencia ficción», «Viajes», «Naturaleza», «Clásicos»; `clubEmblemUrl(key) => 'preset:' + key`; `clubEmblemOf(coverUrl: string | null) => emblem | null`.
- `ClubEmblem({ coverUrl, size }: { coverUrl: string | null; size: number })`: round badge with the emblem image on its `bg`, or the users icon on `Colors.chip` when `clubEmblemOf` is null. Used by `ClubCard` (46) and the club page header (58).
- `useEditClub(id: string)` → `{ save(changes: { name?: string; description?: string; coverUrl?: string | null }): Promise<ClubDetail>; saving: boolean }` (PATCH, trims name/description, empty description → null, `markDataChanged()`).
- `useCreateClub().create(name, description, coverUrl: string | null = null)`.

- [ ] **Step 1: Failing tests** — `clubEmblems`: keys equal `CLUB_EMBLEM_KEYS` from the API; `clubEmblemOf('preset:nope')` and `clubEmblemOf('https://x')` are null. `useEditClub`: PATCH body `{ name: 'Nuevo nombre', description: null, coverUrl: 'preset:viajes' }` from `save({ name: ' Nuevo nombre ', description: '  ', coverUrl: 'preset:viajes' })`. Club card with `coverUrl: 'preset:fantasia'` renders an image with `accessibilityLabel` «Emblema Fantasía»; with an unknown value it renders no emblem image.
- [ ] **Step 2:** `npx jest src/__tests__/clubs-api.test.tsx src/__tests__/clubs.test.tsx` → FAIL.
- [ ] **Step 3:** Implement (move the club page file with `git mv`).
- [ ] **Step 4:** Same command + `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `"Show club emblems and add the club edit hook"`.

### Task 3: Edit screen, emblem picker and «Editar club»

**Files:** Create `src/components/ClubForm.tsx`, `app/(tabs)/comunidad/club/[id]/editar.tsx`; modify `app/(tabs)/comunidad/nuevo-club.tsx`, `app/(tabs)/comunidad/club/[id]/index.tsx`; test `src/__tests__/clubs.test.tsx`.

**Interfaces — Produces:**
- `ClubForm({ initial, submitLabel, busyLabel, busy, error, onSubmit }: { initial: { name: string; description: string; coverUrl: string | null }; submitLabel: string; busyLabel: string; busy: boolean; error: string | null; onSubmit(values: { name: string; description: string; coverUrl: string | null }): void })` — the current «Nuevo club» fields (labels «Nombre del club», «Descripción») plus «Emblema»: a wrapping grid of «Sin emblema» and the 8 emblems, each `accessibilityRole="button"`, `accessibilityLabel` = «Sin emblema» or «Emblema <label>», `accessibilityState={{ selected }}`. Submit disabled while the trimmed name is empty, `busy`, or (when `initial.name` is non-empty) nothing changed.
- `nuevo-club.tsx` uses `ClubForm` (submit «Crear club», busy «Creando…»), sending the emblem.
- `editar.tsx`: header «Editar club»; loads `useClub(id)`; while loading shows a spinner; on `ready` renders `ClubForm` with the club data (submit «Guardar cambios», busy «Guardando…»); on success `router.back()`; on failure «No se pudieron guardar los cambios. Inténtalo de nuevo.»
- Club page: `useRefreshOnFocus(club.refresh)`; when `myRole === 'admin'`, a button «Editar club» that pushes `/comunidad/club/[id]/editar`.

- [ ] **Step 1: Failing tests** — `'shows Editar club only to the club’s admins'`; `'edits the club and shows the new data'` (change name, pick «Emblema Misterio», clear description, press «Guardar cambios» → PATCH body `{ name, description: null, coverUrl: 'preset:misterio' }`, back on the club page with the new name); `'keeps Guardar cambios disabled while nothing changed'`; `'says so when the changes cannot be saved'` (PATCH 403); `'creates a club with an emblem'` (POST body has `coverUrl: 'preset:fantasia'`).
- [ ] **Step 2:** `npx jest src/__tests__/clubs.test.tsx` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npx jest` and `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `"Let club admins edit the club and pick an emblem"`.

### Task 4: Docs and full verification

- [ ] Update `CLAUDE.md` (Datos: club emblems, `comunidad/club/[id]/editar`, `useEditClub`; Backend: `PATCH /api/clubs/:id` validation and emblem values).
- [ ] `npm test`, `npx tsc --noEmit`, `npx expo export --platform android|ios` into a temp dir outside the repo → all pass.
- [ ] Commit `"Document club editing and emblems"`.
