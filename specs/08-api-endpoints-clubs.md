# SPEC 08 — API endpoints: Clubs

**Estado:** implementada  
**Fecha:** 2026-12-08  
**Depende de:** SPEC 05  
**Objetivo:** Crear los endpoints REST de Vercel para la gestión de clubs de lectura: crear y administrar clubs, gestionar miembros y llevar un historial de libros leídos en grupo.

---

## Alcance

### Dentro de esta spec

- `GET /api/clubs` — catálogo de clubs (público).
- `POST /api/clubs` — crear club (cualquier usuario autenticado).
- `GET /api/clubs/[id]` — detalle del club (público).
- `PATCH /api/clubs/[id]` — editar club (creator o club-admin).
- `DELETE /api/clubs/[id]` — borrar club (creator o club-admin).
- `GET /api/clubs/[id]/members` — listar miembros (público).
- `POST /api/clubs/[id]/members` — unirse al club (auto-unión).
- `DELETE /api/clubs/[id]/members/[userId]` — salir del club (uno mismo) o expulsar (creator o club-admin).
- `PATCH /api/clubs/[id]/members/[userId]` — promover a admin (creator o club-admin).
- `GET /api/clubs/[id]/books` — historial de libros del club (público).
- `POST /api/clubs/[id]/books` — añadir libro al club (cualquier miembro).
- `PATCH /api/clubs/[id]/books/[bookId]` — actualizar estado del libro (`is_current`, fechas) (creator o club-admin).
- `DELETE /api/clubs/[id]/books/[bookId]` — eliminar libro del club (creator o club-admin).

### Fuera de esta spec

- **Spec 09:** posts, comentarios, likes y seguidores.
- Clubs privados (`is_public = false`) e invitaciones — todos los clubs de esta spec son públicos.
- Transferir la propiedad del club a otro miembro.
- Paginación avanzada (cursor-based).

---

## Modelo de datos

No se crean tablas nuevas. Esta spec usa `clubs`, `club_members` y `club_books` del schema existente.

**Notas de comportamiento:**

- Al crear un club (`POST /api/clubs`), el handler añade automáticamente al creador como miembro con `role = 'admin'` en `club_members`.
- El campo `is_public` se fija siempre a `true` en esta spec.
- Pueden existir múltiples libros con `is_current = true` al mismo tiempo (el handler no pone los demás a false).
- El parámetro `[bookId]` en los endpoints de libros referencia `club_books.id`, no `books.id`.

**Patrón de autorización de club-admin** (usado en PATCH/DELETE club, PATCH/DELETE members, PATCH/DELETE books):

```
SELECT role FROM club_members
WHERE club_id = :clubId AND user_id = :userId
```

Si la fila no existe o `role != 'admin'`, devuelve 403. El creador del club (`clubs.creator_id`) siempre tiene permiso aunque no esté en `club_members` como admin (puede darse si alguien lo degrada).

---

## Decisiones de diseño

| Decisión                                       | Alternativa                                         | Motivo                                                                         |
| ---------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------ |
| Clubs siempre públicos                         | Clubs privados desde el inicio                      | Simplifica la spec; los clubs privados requieren un sistema de invitaciones    |
| Cualquier miembro puede añadir libros          | Solo admins                                         | Fomenta la participación; la gestión (editar/borrar) queda reservada a admins  |
| Múltiples libros actuales                      | Solo uno con lógica de desactivación                | El usuario eligió esta opción; más flexible para clubs con lecturas paralelas  |
| El creador se añade como admin automáticamente | El creador tiene que unirse manualmente             | Sin esto, el creador no podría gestionar el club hasta unirse                  |
| `[bookId]` = `club_books.id`                   | `[bookId]` = `books.id`                             | Permite tener el mismo libro varias veces en el historial con fechas distintas |
| Endpoints anidados bajo `/api/clubs/[id]/...`  | Rutas planas `/api/club-members`, `/api/club-books` | Más intuitivo; el club es el recurso raíz de todo lo que cuelga de él          |

---

## Plan de implementación

### 1. `GET /api/clubs` y `POST /api/clubs`

Archivo: `api/clubs/index.ts`

**GET** — no requiere autenticación. Acepta `limit`/`offset`. Devuelve:

```json
{
  "items": [
    {
      "id": "uuid",
      "name": "string",
      "description": "string | null",
      "coverUrl": "string | null",
      "isPublic": true,
      "memberCount": 5,
      "createdAt": "ISO date"
    }
  ],
  "total": 10,
  "limit": 20,
  "offset": 0
}
```

**POST** — requiere autenticación. Body: `{ name, description?, coverUrl? }`. `name` requerido (400 si falta). Tras insertar el club, inserta también una fila en `club_members` con `role = 'admin'` para el creador. Responde 201 con el club creado.

### 2. `GET /api/clubs/[id]`, `PATCH /api/clubs/[id]` y `DELETE /api/clubs/[id]`

Archivo: `api/clubs/[id]/index.ts`

**GET** — no requiere autenticación. Devuelve todos los campos del club. 404 si no existe.

**PATCH** — requiere autenticación + patrón club-admin. Acepta cualquier subconjunto de `{ name, description, coverUrl }`. Responde con el club actualizado.

**DELETE** — requiere autenticación + patrón club-admin. Responde 204. El `ON DELETE CASCADE` elimina `club_members` y `club_books`.

### 3. `GET /api/clubs/[id]/members` y `POST /api/clubs/[id]/members`

Archivo: `api/clubs/[id]/members/index.ts`

**GET** — no requiere autenticación. Devuelve la lista de miembros con su rol y fecha de entrada.

**POST** — requiere autenticación. Auto-unión: añade al usuario autenticado como `member`. Si ya es miembro, responde 409. Si el club no existe, 404.

### 4. `DELETE /api/clubs/[id]/members/[userId]` y `PATCH /api/clubs/[id]/members/[userId]`

Archivo: `api/clubs/[id]/members/[userId].ts`

**DELETE** — salir o expulsar. Requiere autenticación. Dos casos:

- `userId == caller`: cualquier miembro puede salir.
- `userId != caller`: solo el patrón club-admin puede expulsar.
  En ambos casos, 404 si el miembro no existe en el club.

**PATCH** — promover a admin. Requiere autenticación + patrón club-admin. Body: `{ role: 'admin' }`. Solo acepta `role = 'admin'`; cualquier otro valor devuelve 400. 404 si el miembro no existe.

### 5. `GET /api/clubs/[id]/books` y `POST /api/clubs/[id]/books`

Archivo: `api/clubs/[id]/books/index.ts`

**GET** — no requiere autenticación. Devuelve el historial de libros del club con el objeto `book` embebido (título, autor, portada). Acepta `limit`/`offset`.

**POST** — requiere autenticación + ser miembro del club (403 si no es miembro). Body: `{ bookId, startDate?, endDate?, isCurrent? }`. `bookId` referencia `books.id`. Responde 201 con la entrada creada.

### 6. `PATCH /api/clubs/[id]/books/[bookId]` y `DELETE /api/clubs/[id]/books/[bookId]`

Archivo: `api/clubs/[id]/books/[bookId].ts`

Ambos requieren autenticación + patrón club-admin.

**PATCH** — acepta cualquier subconjunto de `{ isCurrent, startDate, endDate }`. Responde con la entrada actualizada. 404 si la entrada de `club_books` no existe.

**DELETE** — responde 204. 404 si no existe.

---

## Criterios de aceptación

- [ ] `npx tsc --noEmit` no da errores con los archivos nuevos.
- [ ] `GET /api/clubs` sin token devuelve la lista de clubs.
- [ ] `POST /api/clubs` crea el club y añade al creador como miembro admin; devuelve 201.
- [ ] `POST /api/clubs` sin token devuelve 401.
- [ ] `PATCH /api/clubs/:id` con token de un no-admin del club devuelve 403.
- [ ] `DELETE /api/clubs/:id` con token de club-admin elimina el club y devuelve 204.
- [ ] `GET /api/clubs/:id/members` devuelve la lista de miembros sin token.
- [ ] `POST /api/clubs/:id/members` une al usuario autenticado y devuelve 201.
- [ ] `POST /api/clubs/:id/members` cuando ya es miembro devuelve 409.
- [ ] `PATCH /api/clubs/:id/members/:userId` promueve a admin y devuelve la entrada actualizada.
- [ ] `DELETE /api/clubs/:id/members/:userId` (auto-salida) elimina la membresía y devuelve 204.
- [ ] `DELETE /api/clubs/:id/members/:userId` (expulsión por admin) elimina la membresía y devuelve 204.
- [ ] `DELETE /api/clubs/:id/members/:userId` por un no-admin expulsando a otro devuelve 403.
- [ ] `POST /api/clubs/:id/books` por un miembro añade el libro y devuelve 201.
- [ ] `POST /api/clubs/:id/books` por un no-miembro devuelve 403.
- [ ] `PATCH /api/clubs/:id/books/:bookId` actualiza `isCurrent` y devuelve la entrada.
- [ ] `DELETE /api/clubs/:id/books/:bookId` elimina la entrada y devuelve 204.
- [ ] `npx expo export --platform android` y `--platform ios` compilan sin errores.
