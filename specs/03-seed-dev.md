# SPEC 03 — Datos de seed para desarrollo

**Estado:** aprobado  
**Fecha:** 2026-12-04  
**Depende de:** SPEC 01, SPEC 02  
**Objetivo:** Crear un script `db/seed.ts` que inserte datos de prueba realistas en todas las tablas de usuario del branch `dev` de Neon, con protección explícita que impide su ejecución contra la base de datos de producción.

---

## Alcance

### Dentro de esta spec

- Variable de entorno `NEON_BRANCH=dev` en `.env.local` como guardia de ejecución.
- Script `db/seed.ts` que:
  - Aborta si `NEON_BRANCH !== 'dev'`.
  - Trunca las 17 tablas de datos de usuario (con `CASCADE`) en orden inverso de dependencia.
  - Reinsertar datos de prueba para las 17 tablas en orden de dependencia.
- Volumen: ~5–10 filas en las tablas principales (`users`, `books`); tablas secundarias proporcionales.

### Fuera de esta spec

- Modificar `reader_levels` y `genres`: ya están pobladas por `db/schema.sql` y no se tocan.
- Seed para entornos de CI o testing automatizado.
- Generación automática de datos (faker). Los datos son literales en el script.
- Interfaz de línea de comandos para elegir subsets de tablas.
- Revertir o "unseed" sin truncar (rollback parcial).

---

## Modelo de datos

No se introducen tablas nuevas. El script opera sobre el schema existente de `db/schema.sql`.

**Tablas que el script NO toca** (catálogo estático, ya insertado por el schema):

- `reader_levels`
- `genres`

**Tablas que el script trunca y repuebla** (en orden de dependencia para inserción):

| Orden | Tabla                  | Depende de                    |
| ----- | ---------------------- | ----------------------------- |
| 1     | `users`                | `reader_levels` (FK nullable) |
| 2     | `books`                | —                             |
| 3     | `book_genres`          | `books`, `genres`             |
| 4     | `user_favorite_genres` | `users`, `genres`             |
| 5     | `user_books`           | `users`, `books`              |
| 6     | `reviews`              | `users`, `books`              |
| 7     | `diary_entries`        | `users`, `books`              |
| 8     | `challenges`           | `users` (created_by nullable) |
| 9     | `user_challenges`      | `users`, `challenges`         |
| 10    | `user_coins`           | `users`                       |
| 11    | `clubs`                | `users` (creator_id NOT NULL) |
| 12    | `club_members`         | `clubs`, `users`              |
| 13    | `club_books`           | `clubs`, `books`, `users`     |
| 14    | `posts`                | `users`, `clubs`, `books`     |
| 15    | `post_likes`           | `posts`, `users`              |
| 16    | `comments`             | `posts`, `users`              |
| 17    | `user_follows`         | `users`                       |

---

## Plan de implementación

### 1. Añadir `NEON_BRANCH=dev` a `.env.local`

```
NEON_BRANCH=dev
```

Esta variable nunca se configura en Vercel (ni en Development ni en Production), así que el script es imposible de ejecutar desde un entorno desplegado.

### 2. Crear `db/seed.ts`

El script sigue esta estructura:

**a) Guardia de entorno**  
Carga `.env.local` con `dotenv`. Si `process.env.NEON_BRANCH !== 'dev'`, imprime un mensaje de error claro y termina con `process.exit(1)`.

**b) Conexión**  
Reutiliza el patrón de `db/verify.ts`: `neon(process.env.DATABASE_URL!)`.

**c) Truncado**  
Una sola instrucción `TRUNCATE` con `CASCADE` sobre las 17 tablas en orden inverso de dependencia (o en cualquier orden con `CASCADE` — PostgreSQL resuelve las dependencias). Esto garantiza idempotencia.

> Nota: `TRUNCATE` no dispara los triggers de fila de PostgreSQL, así que `trg_sync_user_level` y `trg_sync_book_rating` no se ejecutan durante el truncado.

**d) Inserción en orden de dependencia**  
El script usa variables locales para guardar los IDs generados al insertar (`gen_random_uuid()` o `RETURNING id`) y los referencia en las inserciones posteriores.

Volúmenes orientativos:

- `users`: 5 filas. `clerk_id` con valor ficticio: `seed_user_1` … `seed_user_5`.
- `books`: 8 filas (mezcla de `book`, `comic`, `manga`).
- `book_genres`: 2–3 géneros por libro.
- `user_favorite_genres`: 2–4 géneros por usuario.
- `user_books`: 3–5 entradas por usuario, con distintos `status` (`want`, `reading`, `finished`).
- `reviews`: una por cada `user_books` con `status='finished'`.
- `diary_entries`: 2–3 entradas por libro en `status='reading'`.
- `challenges`: 5 retos del sistema (`is_system=true`), uno por `challenge_type`.
- `user_challenges`: cada usuario participa en 1–2 retos.
- `user_coins`: inserción directa (sin pasar por el trigger), 1–3 monedas por tier y usuario.
- `clubs`: 2 clubes.
- `club_members`: 3 miembros por club (incluido el creador como `admin`).
- `club_books`: 1 libro actual por club.
- `posts`: 5 posts (mezcla de globales y de club).
- `post_likes`: 2–3 likes por post.
- `comments`: 2–3 comentarios por post.
- `user_follows`: 4–6 relaciones de seguimiento.

**e) Resumen final**  
El script imprime una línea por tabla con el recuento de filas insertadas, igual que `db/verify.ts` imprime las tablas.

### 3. Verificar

```bash
npx tsx db/seed.ts
```

---

## Criterios de aceptación

- [ ] `.env.local` tiene `NEON_BRANCH=dev`.
- [ ] `npx tsx db/seed.ts` sin `NEON_BRANCH=dev` (o con valor distinto de `'dev'`) termina con código de salida 1 y un mensaje de error legible.
- [ ] `npx tsx db/seed.ts` con `NEON_BRANCH=dev` termina sin errores y muestra el resumen de filas insertadas.
- [ ] Las 17 tablas de usuario tienen al menos 1 fila tras la ejecución.
- [ ] `users` tiene exactamente 5 filas con `clerk_id` del patrón `seed_user_N`.
- [ ] Ejecutar el script dos veces seguidas produce el mismo número de filas (idempotencia por truncado previo).
- [ ] `npx tsc --noEmit` no falla por `db/seed.ts`.
- [ ] `npx expo export --platform android` y `--platform ios` compilan sin errores (el script es un archivo de Node, no forma parte del bundle).

---

## Decisiones tomadas

| Decisión                             | Alternativa descartada                               | Motivo                                                                                                                                              |
| ------------------------------------ | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEON_BRANCH=dev` como guardia       | Detectar el hostname del endpoint Neon               | El hostname del branch `dev` cambia al recrearlo; una variable explícita es estable y no se rompe con operaciones de infraestructura                |
| `TRUNCATE ... CASCADE` al inicio     | Upsert / skip si existe                              | El estado conocido es más valioso para pruebas que preservar datos previos; el truncado garantiza que el script es el origen único de verdad en dev |
| Datos literales en el script         | Faker / librerías de generación                      | Datos fijos son reproducibles y fáciles de inspeccionar; el volumen (5–10 filas) no justifica una librería de generación                            |
| No tocar `genres` ni `reader_levels` | Truncar y recrear también los catálogos              | Son catálogos del sistema insertados por `db/schema.sql`; el seed no debería ser responsable de recrear datos estáticos de configuración            |
| `user_coins` insertado directamente  | Insertar via `user_challenges` completados (trigger) | El trigger solo dispara al actualizar `status` a `completed`; la inserción directa es más simple y explícita para datos de prueba                   |

---

## Riesgos

- **Triggers de fila activos durante la inserción.** `trg_sync_user_level` se dispara al insertar `user_books`, y `trg_sync_book_rating` al insertar `reviews`. Ambos son seguros en este contexto, pero si el script inserta en orden incorrecto (p.ej. `reviews` antes que `users` o `books`) PostgreSQL fallará con FK violation. El orden de inserción de la sección anterior debe respetarse.
- **`clerk_id` ficticio en Clerk.** Si en algún momento se ejecuta una lógica de servidor que llama a la API de Clerk para resolver `seed_user_N`, fallará. No es un problema mientras las API routes no estén implementadas, pero hay que tenerlo en cuenta al implementar endpoints que consuman `users`.
