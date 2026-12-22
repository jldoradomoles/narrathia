# Migraciones de la base de datos

`db/schema.sql` crea la base de datos desde cero y no se puede volver a aplicar sobre una que ya existe.
Los cambios en una base de datos existente van aquí, numerados, y también en `schema.sql`.

Cada migración se puede aplicar más de una vez sin romper nada (`IF NOT EXISTS`, `CREATE OR REPLACE`).

## Cómo aplicar una migración

El script usa el `DATABASE_URL` de `.env.local`, así que se aplica a la rama de Neon a la que apunte:

```bash
npx tsx db/apply-migration.ts db/migrations/001-catalogue-indexes.sql
npx tsx db/apply-migration.ts db/migrations/002-scale.sql
npx tsx db/apply-migration.ts db/migrations/003-forum.sql
npx tsx db/apply-migration.ts db/migrations/004-challenges.sql
npx tsx db/apply-migration.ts db/migrations/005-user-challenges.sql
npx tsx db/apply-migration.ts db/migrations/006-own-images.sql
npx tsx db/apply-migration.ts db/migrations/007-annual-reading.sql
npx tsx db/apply-migration.ts db/migrations/008-admin.sql
npx tsx db/apply-migration.ts db/migrations/009-neutral-reader-levels.sql
npx tsx db/apply-migration.ts db/migrations/010-six-challenges.sql
```

Aplícalas **en orden**.

## Estado en cada rama de Neon

| Migración | Qué hace | `dev` | `main` (producción) |
|---|---|---|---|
| `001-catalogue-indexes.sql` | ISBN único (`books_isbn_key`) e índices de trigramas (`pg_trgm`) para buscar por título o autor/a | Aplicada | Aplicada (2026-12-14) |
| `002-scale.sql` | Tablas `isbn_lookups` (caché de búsquedas por ISBN) y `api_rate_limits` (límites de uso); columna `books.rating_sum` y trigger `sync_book_rating` incremental | Aplicada | Aplicada (2026-12-14) |
| `003-forum.sql` | Columna `posts.category` (`recomendaciones`, `preguntas`, `varios`), `posts.title` opcional e índices del foro global | Aplicada (2026-12-15) | Aplicada (2026-12-15) |
| `004-challenges.sql` | Retos de la pestaña Retos: `challenges.type` pasa a texto con CHECK (se borra el enum `challenge_type`), columnas `slug`, `audience`, `is_monthly`, `genre_slugs`, `art`, `sort_order`; `user_challenges.period` (único por usuario, reto y periodo); tabla `challenge_books`; el trigger de monedas también actúa al insertar; inserta los 10 retos de la pestaña | Aplicada (2026-12-15) | Aplicada (2026-12-15) |
| `005-user-challenges.sql` | Retos creados por los lectores: público `comunidad` en `challenges.audience`, columnas `starts_on` y `ends_on`, índice `challenges_created_by_idx` | Aplicada (2026-12-15) | Aplicada (2026-12-17) |
| `006-own-images.sql` | Columnas `posts.image_url` y `challenges.image_url` (imágenes subidas a Vercel Blob) | Aplicada (2026-12-17) | Aplicada (2026-12-17) |
| `007-annual-reading.sql` | Reto anual «Más libros leídos del año»: tablas `annual_reading_winners` (ganador de cada año cerrado y si ya vio el confeti) y `annual_reading_results` (clasificación final) | Aplicada (2026-12-17) | Aplicada (2026-12-17) |
| `008-admin.sql` | Panel de administración: columnas `users.banned_at` y `users.ban_reason` (baneo en modo solo lectura) y tabla `admin_actions` (registro de lo que hacen los administradores) | Aplicada (2026-12-17) | Aplicada (2026-12-17) |
| `009-neutral-reader-levels.sql` | Nombres de nivel de lector neutros (Aprendiz, Ratón de biblioteca, Mente curiosa, Alma aventurera, Trotamundos, Cuentacuentos, Guía, Prodigio, Leyenda) en `reader_levels`; conserva los `id` | Aplicada (2026-12-18) | Aplicada (2026-12-18) |
| `010-six-challenges.sql` | Los cinco retos mensuales de la pestaña Retos y el tipo `forum_posts`; retira (sin borrarlos) los retos anteriores y los creados por los lectores | Aplicada (2026-12-21) | Aplicada (2026-12-21) |

## Antes de desplegar la API en producción

Una migración nueva se aplica en `main` **antes** de desplegar en producción la API que la usa. Si no se hace así, las partes de la API que dependen de ella fallan. Por ejemplo, sin la `002`, la búsqueda por ISBN y el alta de libros fallarían porque usan `isbn_lookups` y `api_rate_limits`.

Pasos para `main` (también se puede pegar cada archivo entero, en orden, en el SQL Editor de Neon con la rama `main` seleccionada):

1. Busca ISBN repetidos, que impedirían crear el índice único de la `001`:
   ```sql
   SELECT isbn, COUNT(*) FROM books WHERE isbn IS NOT NULL GROUP BY isbn HAVING COUNT(*) > 1;
   ```
   Si sale alguno, decide qué libro se queda antes de seguir.
2. Cambia temporalmente `DATABASE_URL` en `.env.local` por la cadena de conexión de la rama `main` (y `NEON_BRANCH=main`), o exporta esas variables solo para el comando.
3. Aplica las migraciones pendientes, en orden, con los comandos de arriba.
4. Comprueba las tablas con `npx tsx db/verify.ts`.
5. Vuelve a dejar `.env.local` apuntando a `dev`.
6. Actualiza la tabla de estado de este archivo.
