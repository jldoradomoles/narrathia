# Reto anual «Más libros leídos del año» — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una clasificación anual de libros terminados para todos los lectores, visible como tarjeta especial en «Para todos», que se cierra el 31-12 a las 12:00 (Madrid) y celebra al ganador con confeti al entrar en Retos.

**Architecture:** Cierre perezoso: cualquier petición al tablero o a la clasificación comprueba si ya pasó el corte y, si el año no está cerrado, lo cierra con una única sentencia SQL idempotente (`ON CONFLICT DO NOTHING` sobre el año). La lógica de fechas es pura (`api/_annualReading.ts`). La app recibe un resumen en `GET /api/challenge-board` y la clasificación completa en `GET /api/annual-ranking`.

**Tech Stack:** Vercel function `api/router.ts`, Neon (`neon()` SQL), Expo Router, React Native `Animated` (core) para el confeti, Jest + jest-expo.

**Spec:** `docs/superpowers/specs/2026-12-17-reto-anual-libros-design.md`

## Global Constraints

- Corte: **31 de diciembre a las 12:00, hora de España** (`Europe/Madrid`). En diciembre España está siempre en UTC+1 → corte = `Date.UTC(year, 11, 31, 11, 0, 0)`.
- El año en curso es el año natural de Madrid (`Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' })`).
- Primer año del reto: **2026** (`FIRST_ANNUAL_YEAR`); nunca se cierra un año anterior.
- Cuenta `user_books` con `status = 'finished'` y `end_date` entre `YYYY-01-01` y `YYYY-12-31`.
- Orden: libros DESC, `MAX(end_date)` ASC (llegó antes), `users.created_at` ASC, `users.id`.
- Clasificación mostrada: 20 primeros (`RANKING_SIZE`) más el lector si tiene algún libro.
- Sin ganador si nadie tiene libros: fila en `annual_reading_winners` con `user_id` nulo.
- Sin `Cache-Control` en los endpoints nuevos.
- Sin campana, sin lista de avisos, sin push, sin tarea programada.
- Textos en español; código, archivos y commits en inglés. Tokens de `@/theme`; textos ≥ 10 px.
- Confeti con `Animated` de `react-native` (no `react-native-reanimated`: evita simularlo en Jest; mismo resultado, sin módulos nativos nuevos). Cambio menor respecto al spec.

## Review Focus

1. **Visitas entre el corte y la medianoche, o primera visita ya en enero:** el año anterior sin cerrar debe cerrarse igualmente (con sus libros), no saltarse. → Task 2, prueba «closes the previous year on the first visit in January».
2. **Dos peticiones a la vez tras el corte:** solo un cierre; el segundo no duplica resultados ni cambia el ganador. → Task 2, prueba «closing is a single idempotent statement».
3. **Libro registrado después del cierre con `end_date` del año cerrado:** no cambia la clasificación congelada. → Task 2, prueba «a closed year reads the frozen results».
4. **Lector sin libros en el año:** la tarjeta dice «Aún no has terminado ningún libro este año» y no aparece en la lista. → Task 4.
5. **El ganador cierra el mensaje sin conexión / el POST falla:** el modal se cierra igualmente y volverá a salir la próxima vez (no se marca celebrado). → Task 5.

---

### Task 1: Base de datos y fechas del reto

**Files:**
- Create: `db/migrations/007-annual-reading.sql`
- Modify: `db/schema.sql` (tras `challenge_books`), `db/migrations/README.md` (comando y fila «007», `dev`/`main`: «Pendiente»)
- Create: `api/_annualReading.ts`
- Test: `src/__tests__/annualReading.test.ts`

**Interfaces:**
- Produces:
  - `FIRST_ANNUAL_YEAR = 2026`
  - `madridYear(now: Date): number`
  - `annualCloseAt(year: number): Date` → `Date.UTC(year, 11, 31, 11)`
  - `yearsToClose(now: Date): number[]` → los años `≥ FIRST_ANNUAL_YEAR` entre `madridYear(now) - 1` y `madridYear(now)` cuyo corte `<= now`, ascendentes.
  - Tablas:
    ```sql
    CREATE TABLE IF NOT EXISTS annual_reading_winners (
      year          SMALLINT    PRIMARY KEY,
      user_id       UUID        REFERENCES users(id) ON DELETE SET NULL,
      books_count   INTEGER     NOT NULL DEFAULT 0,
      closed_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
      celebrated_at TIMESTAMPTZ
    );
    CREATE TABLE IF NOT EXISTS annual_reading_results (
      year        SMALLINT NOT NULL,
      user_id     UUID     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      position    INTEGER  NOT NULL,
      books_count INTEGER  NOT NULL,
      PRIMARY KEY (year, user_id)
    );
    CREATE INDEX IF NOT EXISTS annual_reading_results_position_idx ON annual_reading_results (year, position);
    ```

- [ ] **Step 1: Write the failing tests** (`annualReading.test.ts`)
  - `madridYear(new Date('2026-12-31T22:59:00Z'))` → `2026`; `madridYear(new Date('2026-12-31T23:00:00Z'))` → `2027`.
  - `annualCloseAt(2026).toISOString()` → `'2026-12-31T11:00:00.000Z'`.
  - `yearsToClose(new Date('2026-12-31T10:59:59Z'))` → `[]`; `('2026-12-31T11:00:00Z')` → `[2026]`; `('2027-01-02T09:00:00Z')` → `[2026]`; `('2027-12-31T12:00:00Z')` → `[2026, 2027]`; `('2026-06-01T00:00:00Z')` → `[]` (2025 < FIRST_ANNUAL_YEAR).
  - Schema: `db/schema.sql` contiene `CREATE TABLE annual_reading_winners` y `CREATE TABLE annual_reading_results`, y `007-annual-reading.sql` contiene ambas con `IF NOT EXISTS`.
- [ ] **Step 2:** `npx jest src/__tests__/annualReading.test.ts` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar `api/_annualReading.ts`, la migración y las tablas en `schema.sql` (en `schema.sql` sin `IF NOT EXISTS`, como el resto).
- [ ] **Step 4:** Misma orden → PASS.
- [ ] **Step 5: Commit** `git commit -m "Add annual reading challenge tables and dates"`

### Task 2: API — clasificación, cierre y celebración

**Files:**
- Modify: `api/router.ts` (sección nueva `// ─── Annual reading ───` tras Ranking; rutas en el despacho)
- Test: `src/__tests__/api-annual-ranking.test.ts` (mismo arnés que `api-challenges.test.ts`: `mockSql`, `answers`, `call`, `sent`)

**Interfaces:**
- Consumes: `madridYear`, `annualCloseAt`, `yearsToClose` (Task 1); `boardUserId` y `RANKING_SIZE` de `router.ts`.
- Produces (respuestas JSON):
  ```ts
  type AnnualReader = { position: number; id: string; username: string; displayName: string; avatarUrl: string | null; books: number; isMe: boolean };
  type AnnualRanking = { year: number; closed: boolean; closesAt: string; items: AnnualReader[];
                         winner: { username: string; displayName: string; books: number } | null };
  type AnnualSummary = { year: number; closed: boolean; me: { position: number; books: number } | null;
                         leader: { username: string; displayName: string; books: number } | null };
  ```
  - `closeAnnualYears(sql, now: Date): Promise<void>` — para cada año de `yearsToClose(now)` que no esté en `annual_reading_winners` (una consulta `SELECT year … WHERE year = ANY(...)`), una sola sentencia:
    `WITH ranked AS (…clasificación del año…), claimed AS (INSERT INTO annual_reading_winners (year, user_id, books_count) SELECT y, (top 1 user_id), COALESCE(top 1 books, 0) ON CONFLICT (year) DO NOTHING RETURNING year) INSERT INTO annual_reading_results (year, user_id, position, books_count) SELECT … FROM ranked WHERE EXISTS (SELECT 1 FROM claimed)`.
  - `loadAnnualRanking(sql, userId, now): Promise<AnnualRanking>` — llama a `closeAnnualYears`; año = `madridYear(now)`; si hay fila en winners para ese año, lee `annual_reading_results` (top 20 + lector) y el ganador; si no, calcula en vivo con la misma clasificación (`ROW_NUMBER() OVER (ORDER BY COUNT(*) DESC, MAX(ub.end_date), u.created_at, u.id)`), top 20 + lector si tiene libros.
  - `GET /api/annual-ranking` → `200 AnnualRanking`.
  - `GET /api/challenge-board` añade `annual: AnnualSummary` (derivado de `loadAnnualRanking`: `me` = item con `isMe`, `leader` = posición 1) y `annualWin: { year: number; books: number } | null` (`SELECT year, books_count FROM annual_reading_winners WHERE user_id = $me AND celebrated_at IS NULL ORDER BY year DESC LIMIT 1`). El POST del tablero no cambia.
  - `POST /api/annual-ranking/:year/celebrated` → `UPDATE annual_reading_winners SET celebrated_at = now() WHERE year = $y AND user_id = $me AND celebrated_at IS NULL RETURNING year`; además `SELECT` si ya estaba celebrado: `204` si el lector es el ganador de ese año, `404` si no; `400` si `year` no es un entero de 4 cifras; `405` otros métodos.
  - Rutas: `len === 1 && s0 === 'annual-ranking'`; `len === 3 && s0 === 'annual-ranking' && s2 === 'celebrated'` (`req.query.year = s1`).

- [ ] **Step 1: Write the failing tests** — fijar la hora con `jest.useFakeTimers({ now: new Date(...) })` (o `jest.setSystemTime`) y `jest.useRealTimers()` en `afterEach`:
  - «live ranking before the cut-off»: `now = 2026-12-17T10:00Z`, sin fila de winners → `GET annual-ranking` 200 con `{ year: 2026, closed: false, closesAt: '2026-12-31T11:00:00.000Z' }`, `items` mapeados (`position`, `books`, `isMe`), y **ninguna** sentencia `INSERT INTO annual_reading_winners` enviada.
  - «closes the year on the first visit after noon»: `now = 2026-12-31T11:05Z`, winners vacío → se envía exactamente una sentencia que contiene `INSERT INTO annual_reading_winners` y `INSERT INTO annual_reading_results`, con `2026` entre sus valores.
  - «closes the previous year on the first visit in January»: `now = 2027-01-01T08:00Z`, winners vacío → sentencia de cierre con `2026`; la respuesta es del año `2027`, `closed: false`.
  - «closing is a single idempotent statement»: la sentencia de cierre contiene `ON CONFLICT (year) DO NOTHING` y `WHERE EXISTS (SELECT 1 FROM claimed)`.
  - «a closed year reads the frozen results»: winners tiene 2026 → la clasificación se lee de `FROM annual_reading_results` (no de `user_books`), `closed: true`, `winner` relleno; no se envía cierre.
  - «board carries annual summary and annualWin»: `GET challenge-board?today=2026-12-31` con `now` tras el corte → `annual.me = { position: 1, books: 12 }`, `annual.leader`, `annualWin = { year: 2026, books: 12 }` cuando la consulta de winners no celebrados devuelve fila; `annualWin: null` si no.
  - «celebrated»: 204 para el ganador (UPDATE con `celebrated_at = now()`), 404 para otro lector, 400 con `year = 'abc'`.
- [ ] **Step 2:** `npx jest src/__tests__/api-annual-ranking.test.ts` → FAIL (404/rutas inexistentes). Asegurar que `src/__tests__/api-challenges.test.ts` sigue verde: añadir a sus `answers` por defecto respuestas vacías para las consultas anuales si hiciera falta.
- [ ] **Step 3:** Implementar en `router.ts` según las interfaces.
- [ ] **Step 4:** `npx jest src/__tests__/api-annual-ranking.test.ts src/__tests__/api-challenges.test.ts` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Add annual reading ranking API with lazy close"`

### Task 3: Hooks de la app y `Standings` reutilizable

**Files:**
- Modify: `src/api/challenges.ts`, `src/components/Ranking.tsx`
- Test: `src/__tests__/challenges.test.tsx` (los existentes deben seguir verdes)

**Interfaces:**
- Produces:
  - Tipos `AnnualReader`, `AnnualRanking`, `AnnualSummary`, `AnnualWin = { year: number; books: number }` (idénticos a Task 2).
  - `useChallengeBoard()` pasa a `useApiGet<{ items: BoardChallenge[]; annual?: AnnualSummary; annualWin?: AnnualWin | null }>` (opcionales: las pruebas antiguas no los mandan).
  - `useAnnualRanking()` → `useApiGet<AnnualRanking>('/api/annual-ranking')`.
  - `useCelebrateAnnualWin(): (year: number) => Promise<void>` → `apiPost('/api/annual-ranking/${year}/celebrated', {}, token)` y `markDataChanged()`; propaga el error.
  - En `Ranking.tsx`: `export type StandingReader = { rank: number; id: string; username: string; displayName: string; avatarUrl: string | null; isMe: boolean; value: number }` y `export function Standings({ readers, unit, empty }: { readers: StandingReader[]; unit: 'narras' | 'books'; empty: string })`. `unit = 'books'` muestra `«N libros»` (`«1 libro»`) en lugar de `Narras`. `Ranking` lo usa con `unit="narras"`, `empty="Aún nadie ha ganado Narras aquí"` y `value = narras`.
- [ ] **Step 1:** Refactor sin cambio de comportamiento; `npx jest src/__tests__/challenges.test.tsx` → PASS (Ranking igual que antes).
- [ ] **Step 2: Commit** `git commit -m "Share ranking standings and add annual ranking hooks"`

### Task 4: Tarjeta en «Para todos» y ficha `retos/anual`

**Files:**
- Create: `app/(tabs)/retos/anual.tsx`
- Modify: `src/components/ChallengeBoard.tsx`
- Test: `src/__tests__/annual-challenge.test.tsx` (fetch simulado como `challenges.test.tsx`, con `annual` en el tablero y `/api/annual-ranking`)

**Interfaces:**
- Consumes: `useChallengeBoard`, `useAnnualRanking`, `Standings` (Task 3); `Crown` de `ChallengeArt`.
- Produces: `AnnualCard({ summary }: { summary: AnnualSummary })`, solo en el chip `todos`, antes de las demás tarjetas; `accessibilityRole="button"`, `onPress → router.push('/retos/anual')`.

Textos exactos:
- Título: `Más libros leídos de ${year}`; subtítulo: `Todos participan · se cierra el 31 de diciembre a las 12:00`.
- Abierto: con `me` → `Vas el n.º ${position} con ${books} ${books === 1 ? 'libro' : 'libros'}`; sin `me` → `Aún no has terminado ningún libro este año`. Con `leader` → `En cabeza: ${displayName} (${books} …)`; sin líder → `Nadie ha terminado aún ningún libro`.
- Cerrado: `Reto cerrado · Ganador: ${displayName} (${books} …)`; sin ganador → `Reto cerrado · Sin ganador este año`.
- Ficha: `ScreenHeader` «Reto anual», el mismo título del año, la línea de estado (abierto/cerrado como arriba) y `Standings` con `unit="books"`, `empty="Nadie ha terminado aún ningún libro este año"`, `value = books`, `rank = position`.

- [ ] **Step 1: Write the failing tests:**
  - La tarjeta «Más libros leídos de 2026» sale en «Para todos» con «Vas el n.º 3 con 7 libros» y «En cabeza: Ana García (12 libros)», y no sale al pulsar «Lectores expertos».
  - Sin `me`: «Aún no has terminado ningún libro este año».
  - Cerrado: «Reto cerrado · Ganador: Ana García (12 libros)».
  - Pulsarla abre la ficha y muestra los lectores de `/api/annual-ranking` con «12 libros».
- [ ] **Step 2:** `npx jest src/__tests__/annual-challenge.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar. Si `tsc` rechaza `/retos/anual`, arrancar `npx expo start` un momento para regenerar los tipos de rutas.
- [ ] **Step 4:** Misma orden → PASS.
- [ ] **Step 5: Commit** `git commit -m "Show the annual reading challenge card and standings"`

### Task 5: Confeti y mensaje para el ganador

**Files:**
- Create: `src/components/Confetti.tsx`, `src/components/AnnualWinCelebration.tsx`
- Modify: `src/components/ChallengeBoard.tsx`
- Test: `src/__tests__/annual-challenge.test.tsx`

**Interfaces:**
- Consumes: `annualWin` del tablero, `useCelebrateAnnualWin` (Task 3).
- Produces:
  - `Confetti({ pieces = 48 }: { pieces?: number })`: capa `StyleSheet.absoluteFill`, `pointerEvents="none"`, `accessibilityElementsHidden`; papelitos (rectángulos) y estrellas (`Icon name="star"`) con colores de `Colors` (`primary`, `gold`, `goldLight` y otro de la paleta), cayendo desde arriba con `Animated.timing` (`useNativeDriver: true`), giro y retardo aleatorio; unos 3 s y se repite mientras está visible.
  - `AnnualWinCelebration({ win, onClose }: { win: AnnualWin; onClose: () => void })`: `Modal` transparente con `Confetti`, `Crown` dorada, título `¡Enhorabuena!`, texto `Has ganado el reto anual de más libros leídos de ${year} con ${books} ${libro|libros}.` y botón `¡Genial!`.
  - En `ChallengeBoard`: si `board.data.annualWin` y no se ha cerrado en esta sesión, muestra la celebración; `¡Genial!` la oculta en el acto y llama a `celebrate(year)`; si falla, no hace nada más (volverá a salir la próxima vez).
- [ ] **Step 1: Write the failing tests:**
  - Con `annualWin: { year: 2026, books: 12 }` → se ve «Has ganado el reto anual de más libros leídos de 2026 con 12 libros.»; al pulsar «¡Genial!» desaparece y se envía `POST …/api/annual-ranking/2026/celebrated`.
  - Con `annualWin: null` → no sale el texto.
  - Si el POST responde 500, el mensaje se cierra igualmente y no hay error sin capturar.
- [ ] **Step 2:** `npx jest src/__tests__/annual-challenge.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Misma orden → PASS.
- [ ] **Step 5: Commit** `git commit -m "Celebrate the annual reading winner with confetti"`

### Task 6: Documentación y verificación final

**Files:**
- Modify: `CLAUDE.md` (Datos y Backend: el reto anual, los endpoints, el cierre perezoso y la migración `007`; cuidado: `CLAUDE.md` tiene cambios del usuario sin commitear, añadir solo las líneas nuevas y commitear solo si el usuario lo pide, o con `git add -p`)
- [ ] **Step 1:** `npm test` → todo PASS.
- [ ] **Step 2:** `npx tsc --noEmit` → sin errores.
- [ ] **Step 3:** `npx expo export --platform android --output-dir <temp>` y `--platform ios` → ambos generan el paquete.
- [ ] **Step 4:** `npx expo-doctor` → sin fallos nuevos (los de versiones ya existían).
- [ ] **Step 5:** Recordar al usuario: aplicar `007` en `dev` y en `main` (`npx tsx db/apply-migration.ts db/migrations/007-annual-reading.sql`) antes de desplegar, y hacer push para regenerar el Preview.
