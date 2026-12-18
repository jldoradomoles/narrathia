# SPEC 05 — API endpoints: Fase 1 (núcleo)

**Estado:** implementado  
**Fecha:** 2026-12-08  
**Depende de:** SPEC 02, SPEC 04  
**Objetivo:** Crear los endpoints REST de Vercel que la app necesita para funcionar en su flujo básico: perfil del usuario, catálogo de libros y géneros, y biblioteca personal.

---

## Alcance

### Dentro de esta spec

- Helper `api/_auth.ts` que extrae y verifica el JWT de Clerk (reutilizado por todos los handlers).
- `GET/PATCH /api/users/me` — perfil propio.
- `DELETE /api/users/[id]` — eliminar usuario (solo admins).
- `GET /api/genres` — catálogo de géneros.
- `GET /api/books` — búsqueda y listado del catálogo.
- `GET /api/books/[id]` — detalle de un libro.
- `GET /api/user-books` — biblioteca personal del usuario autenticado.
- `POST /api/user-books` — añadir un libro a la biblioteca.
- `PATCH /api/user-books/[id]` — actualizar estado de lectura o página actual.
- `DELETE /api/user-books/[id]` — quitar un libro de la biblioteca.

### Fuera de esta spec (fases siguientes)

- **Fase 2:** reseñas (`/api/reviews`) y diario lector (`/api/diary`).
- **Fase 3:** clubs, posts, comentarios, seguidores, retos, monedas.
- Creación de libros en el catálogo (admin; se diseña aparte).
- Géneros favoritos del usuario (`user_favorite_genres`).
- Paginación avanzada (cursor-based); esta fase usa `limit/offset` simple.

---

## Modelo de datos

No se crean tablas nuevas. Esta spec usa las tablas de Fase 1 del schema existente: `users`, `books`, `genres`, `book_genres` y `user_books`.

---

## Decisiones de diseño

| Decisión                               | Alternativa                              | Motivo                                                               |
| -------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------- |
| Helpers en `api/_auth.ts`              | Duplicar la verificación en cada handler | Un único punto de cambio si Clerk cambia la API                      |
| Archivos en `api/` (Vercel serverless) | App Router de Next.js                    | La app es Expo; Vercel Functions es suficiente y ya está configurado |
| Respuestas en camelCase                | snake_case de la DB                      | La app React Native espera camelCase; se transforma en cada handler  |
| `limit` máximo de 50 en listados       | Sin límite                               | Protección básica contra respuestas gigantes                         |

---

## Plan de implementación

### 1. Helper de autenticación (`api/_auth.ts`)

Crear `api/_auth.ts` con una función `requireAuth(req)` que:

- Lee el header `Authorization: Bearer <token>`.
- Llama a `verifyToken` de `@clerk/backend`.
- Devuelve `{ clerkId: string }` si es válido.
- Lanza un objeto `{ status: 401, error: string }` si no lo es.

Ajustar `api/users.ts` para usar `requireAuth` en lugar de repetir la lógica inline.

### 2. `GET /api/users/me` y `PATCH /api/users/me`

Archivo: `api/users/me.ts`

**GET** — devuelve el perfil del usuario autenticado:

```json
{
  "id": "uuid",
  "clerkId": "clerk_xxx",
  "username": "string",
  "displayName": "string",
  "bio": "string | null",
  "avatarUrl": "string | null",
  "role": "user | admin",
  "level": { "id": 1, "slug": "aprendiz", "name": "Aprendiz" } | null,
  "createdAt": "ISO date"
}
```

**PATCH** — acepta cualquier subconjunto de `{ displayName, bio, avatarUrl }`. Responde con el perfil actualizado. No permite cambiar `username` ni `role`.

### 3. `DELETE /api/users/[id]`

Archivo: `api/users/[id].ts`

Requiere autenticación. Además, comprueba que el usuario autenticado tiene `role = 'admin'` consultando su fila en `users`; si no, responde 403.

Elimina la fila del usuario indicado en el path. Por las `ON DELETE CASCADE` del schema, se eliminan en cascada todos sus datos asociados (`user_books`, `reviews`, `diary_entries`, etc.).

No permite que un admin se elimine a sí mismo; responde 400 en ese caso.

Responde 204 sin cuerpo si la eliminación fue correcta. Si el `id` no existe, responde 404.

### 4. `GET /api/genres`

Archivo: `api/genres.ts`

No requiere autenticación. Devuelve todos los géneros ordenados por `name`:

```json
[{ "id": 1, "slug": "aventuras", "name": "Aventuras" }, …]
```

### 5. `GET /api/books` y `GET /api/books/[id]`

Archivos: `api/books/index.ts` y `api/books/[id].ts`

No requieren autenticación.

**GET `/api/books`** — acepta query params:

- `q` (texto): búsqueda por título o autor.
- `genre` (slug): filtra por género.
- `type` (`book | comic | manga | graphic_novel`): filtra por tipo.
- `limit` (número, máx. 50, por defecto 20).
- `offset` (número, por defecto 0).

Devuelve:

```json
{
  "items": [
    {
      "id": "uuid",
      "title": "…",
      "author": "…",
      "type": "book",
      "coverUrl": "…",
      "avgRating": 4.2,
      "ratingCount": 10,
      "genres": [{ "slug": "fantasia", "name": "Fantasía" }]
    }
  ],
  "total": 123,
  "limit": 20,
  "offset": 0
}
```

**GET `/api/books/[id]`** — devuelve el detalle completo del libro (todos los campos de `books` + géneros).

### 6. `GET /api/user-books`

Archivo: `api/user-books/index.ts`

Requiere autenticación. Acepta:

- `status` (`want | reading | finished | abandoned`): filtra por estado.
- `limit` / `offset`.

Devuelve la lista de entradas de `user_books` del usuario, con el objeto `book` embebido (título, autor, portada, tipo).

### 7. `POST /api/user-books`

Mismo archivo que el anterior (`api/user-books/index.ts`), método POST.

Body: `{ bookId: string, status?: reading_status }` (status por defecto `want`).

Responde 201 con la entrada creada. Si ya existe esa combinación `(user_id, book_id)`, responde 409.

### 8. `PATCH /api/user-books/[id]`

Archivo: `api/user-books/[id].ts`

Requiere autenticación. Body: cualquier subconjunto de `{ status, currentPage, startDate, endDate, isFavorite }`.

Solo el dueño del `user_book` puede editarlo; responde 403 si es de otro usuario. Responde con la entrada actualizada.

### 9. `DELETE /api/user-books/[id]`

Mismo archivo que el anterior, método DELETE.

Mismo control de propiedad. Responde 204 sin cuerpo.

---

## Criterios de aceptación

- [ ] `npx tsc --noEmit` no da errores con los archivos nuevos.
- [ ] `DELETE /api/users/:id` sin token devuelve 401.
- [ ] `DELETE /api/users/:id` con token de un usuario normal devuelve 403.
- [ ] `DELETE /api/users/:id` con token de admin elimina el usuario y devuelve 204.
- [ ] `DELETE /api/users/:id` donde el admin intenta eliminarse a sí mismo devuelve 400.
- [ ] `DELETE /api/users/:id` con un UUID que no existe devuelve 404.
- [ ] `GET /api/genres` devuelve la lista de géneros sin token.
- [ ] `GET /api/books` con `q=harry` devuelve libros cuyo título o autor contiene ese texto.
- [ ] `GET /api/books/:id` con un UUID válido devuelve el detalle con sus géneros.
- [ ] `GET /api/users/me` sin token devuelve 401.
- [ ] `GET /api/users/me` con token válido devuelve el perfil del usuario autenticado.
- [ ] `PATCH /api/users/me` actualiza `bio` y devuelve el perfil modificado.
- [ ] `POST /api/user-books` añade un libro y devuelve 201.
- [ ] `POST /api/user-books` con el mismo libro devuelve 409.
- [ ] `PATCH /api/user-books/:id` actualiza `status` a `reading` y devuelve la entrada modificada.
- [ ] `PATCH /api/user-books/:id` con un token de otro usuario devuelve 403.
- [ ] `DELETE /api/user-books/:id` elimina la entrada y devuelve 204.
- [ ] `npx expo export --platform android` y `--platform ios` compilan sin errores.
