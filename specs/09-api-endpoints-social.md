# SPEC 09 — API endpoints: Social (posts, comentarios, likes y seguidores)

**Estado:** aprobada  
**Fecha:** 2026-12-08  
**Depende de:** SPEC 05, SPEC 08  
**Objetivo:** Crear los endpoints REST de Vercel para el foro de posts, comentarios, likes y el sistema de seguidores entre usuarios.

---

## Alcance

### Dentro de esta spec

- `GET /api/posts` — listar posts (público, filtrable por club o globales).
- `POST /api/posts` — crear post (auth; posts de club solo para miembros).
- `GET /api/posts/[id]` — detalle del post (público).
- `PATCH /api/posts/[id]` — editar post (autor o admin del sistema).
- `DELETE /api/posts/[id]` — borrar post (autor o admin del sistema).
- `POST /api/posts/[id]/like` — toggle like (auth).
- `GET /api/posts/[id]/comments` — listar comentarios (público).
- `POST /api/posts/[id]/comments` — crear comentario (auth).
- `PATCH /api/comments/[id]` — editar comentario (solo el autor).
- `DELETE /api/comments/[id]` — borrar comentario (autor del comentario, autor del post o admin del sistema).
- `GET /api/follows/[userId]` — comprobar si el usuario autenticado sigue a otro (auth).
- `POST /api/follows/[userId]` — seguir a un usuario (auth).
- `DELETE /api/follows/[userId]` — dejar de seguir (auth).
- `GET /api/users/[id]/followers` — listar seguidores de un usuario (público).
- `GET /api/users/[id]/following` — listar a quién sigue un usuario (público).

### Modificación de SPEC 05

- `api/users/[id].ts` se migra a `api/users/[id]/index.ts` para permitir los subrutas `/followers` y `/following` (misma ruta Vercel, mismo comportamiento).

### Fuera de esta spec

- Moderación de contenido (reportar posts o comentarios).
- Feed personalizado (posts de usuarios a los que sigo o clubs a los que pertenezco).
- Notificaciones de likes, comentarios o nuevos seguidores.
- Paginación avanzada (cursor-based).

---

## Modelo de datos

No se crean tablas nuevas. Esta spec usa `posts`, `post_likes`, `comments` y `user_follows` del schema existente.

**Notas de comportamiento:**

- `POST /api/posts/[id]/like` es un toggle: si el usuario ya tiene like, lo elimina; si no, lo inserta. Devuelve el nuevo estado (`liked: boolean`) y el recuento actualizado.
- El `likeCount` en las respuestas de posts se calcula mediante subquery o join en tiempo real.
- Para posts de club (`club_id IS NOT NULL`), el handler verifica que el usuario autenticado sea miembro del club consultando `club_members`.
- El parámetro `scope=global` en `GET /api/posts` filtra solo los posts sin `club_id`. Sin filtro devuelve todos.

---

## Decisiones de diseño

| Decisión                                                         | Alternativa                       | Motivo                                                                            |
| ---------------------------------------------------------------- | --------------------------------- | --------------------------------------------------------------------------------- |
| Posts y comentarios públicos                                     | Solo auth                         | Coherente con una red social; fomenta el descubrimiento                           |
| Like como toggle en un endpoint                                  | POST + DELETE separados           | Menos endpoints; el cliente solo necesita una llamada                             |
| DELETE comentario: autor del comentario + autor del post + admin | Solo el autor del comentario      | El autor del post puede limpiar su propio hilo; los admins moderan                |
| DELETE post: autor + admin del sistema                           | Incluir club admins               | La moderación por club admins se añade en una spec posterior                      |
| Migrar `api/users/[id].ts` → `[id]/index.ts`                     | Rutas alternativas para followers | Mantiene el patrón de rutas coherente con clubs de SPEC 08                        |
| `GET /api/follows/:userId` devuelve estado de seguimiento        | Embeber en el perfil              | Permite al cliente comprobar de forma independiente sin cargar el perfil completo |

---

## Plan de implementación

### 1. Migrar `api/users/[id].ts` → `api/users/[id]/index.ts`

Mover el archivo `api/users/[id].ts` a `api/users/[id]/index.ts`. La ruta Vercel `/api/users/:id` no cambia y el comportamiento es idéntico. Este paso libera el nombre `[id]/` como directorio para los pasos siguientes.

Crear también:

**`api/users/[id]/followers.ts`** — `GET` público. Devuelve la lista de usuarios que siguen al usuario indicado (paginado):

```json
{
  "items": [
    {
      "id": "uuid",
      "username": "string",
      "displayName": "string",
      "avatarUrl": "string | null"
    }
  ],
  "total": 10,
  "limit": 20,
  "offset": 0
}
```

**`api/users/[id]/following.ts`** — `GET` público. Mismo formato, devuelve a quién sigue el usuario.

### 2. `GET /api/posts` y `POST /api/posts`

Archivo: `api/posts/index.ts`

**GET** — no requiere auth. Query params opcionales:

- `scope=global`: solo posts sin club (`club_id IS NULL`).
- `clubId` (UUID): solo posts de ese club.
- `bookId` (UUID): solo posts sobre ese libro.
- `limit`/`offset` (máx. 50, default 20).

Respuesta:

```json
{
  "items": [
    {
      "id": "uuid",
      "title": "string",
      "content": "string",
      "clubId": "uuid | null",
      "bookId": "uuid | null",
      "likeCount": 3,
      "commentCount": 1,
      "createdAt": "ISO date",
      "user": {
        "id": "uuid",
        "username": "string",
        "displayName": "string",
        "avatarUrl": "string | null"
      }
    }
  ],
  "total": 25,
  "limit": 20,
  "offset": 0
}
```

**POST** — requiere auth. Body: `{ title, content, clubId?, bookId? }`. `title` y `content` requeridos (400 si faltan). Si se envía `clubId`, verifica que el usuario sea miembro del club (403 si no). Responde 201.

### 3. `GET /api/posts/[id]`, `PATCH /api/posts/[id]` y `DELETE /api/posts/[id]`

Archivo: `api/posts/[id]/index.ts`

**GET** — público. Devuelve el post completo con `likeCount`, `commentCount` y datos del autor. 404 si no existe.

**PATCH** — requiere auth. Solo el autor (`posts.user_id`) o un usuario con `role = 'admin'` puede editar. 403 en otro caso. Acepta `{ title, content }`. Responde con el post actualizado.

**DELETE** — requiere auth. Mismo control de permisos que PATCH. 204 si se elimina. `ON DELETE CASCADE` elimina likes y comentarios.

### 4. `POST /api/posts/[id]/like`

Archivo: `api/posts/[id]/like.ts`

Requiere auth. Toggle:

- Si ya existe una fila en `post_likes` para `(post_id, user_id)`: la elimina (`liked: false`).
- Si no existe: la inserta (`liked: true`).

Responde 200 con `{ liked: boolean, likeCount: number }`.

### 5. `GET /api/posts/[id]/comments` y `POST /api/posts/[id]/comments`

Archivo: `api/posts/[id]/comments.ts`

**GET** — público. Devuelve los comentarios del post ordenados por `created_at ASC`, paginados:

```json
{
  "items": [
    {
      "id": "uuid",
      "content": "string",
      "createdAt": "ISO date",
      "user": {
        "id": "uuid",
        "username": "string",
        "displayName": "string",
        "avatarUrl": "string | null"
      }
    }
  ],
  "total": 5,
  "limit": 20,
  "offset": 0
}
```

**POST** — requiere auth. Body: `{ content }`. `content` requerido (400 si falta). 404 si el post no existe. Responde 201 con el comentario creado.

### 6. `PATCH /api/comments/[id]` y `DELETE /api/comments/[id]`

Archivo: `api/comments/[id].ts`

**PATCH** — requiere auth. Solo el autor del comentario puede editar. 403 si es de otro. Acepta `{ content }`. Responde con el comentario actualizado. 404 si no existe.

**DELETE** — requiere auth. Puede borrar el comentario:

- El autor del comentario.
- El autor del post al que pertenece el comentario.
- Un usuario con `role = 'admin'`.
  403 si ninguna de estas condiciones aplica. 204 si se elimina.

### 7. `GET /api/follows/[userId]`, `POST /api/follows/[userId]` y `DELETE /api/follows/[userId]`

Archivo: `api/follows/[userId].ts`

**GET** — requiere auth. Devuelve `{ following: boolean }` indicando si el usuario autenticado sigue al usuario indicado.

**POST** — requiere auth. Sigue al usuario. 400 si intenta seguirse a sí mismo. 409 si ya lo sigue. 404 si el usuario objetivo no existe. Responde 201 con `{ following: true }`.

**DELETE** — requiere auth. Deja de seguir. 404 si no lo seguía. Responde 204.

---

## Criterios de aceptación

- [ ] `npx tsc --noEmit` no da errores con los archivos nuevos ni con `api/users/[id]/index.ts`.
- [ ] `GET /api/posts` sin token devuelve la lista de posts.
- [ ] `GET /api/posts?scope=global` devuelve solo posts sin club.
- [ ] `POST /api/posts` global con auth crea el post y devuelve 201.
- [ ] `POST /api/posts` con `clubId` por un no-miembro devuelve 403.
- [ ] `PATCH /api/posts/:id` por el autor actualiza el post.
- [ ] `PATCH /api/posts/:id` por un admin del sistema actualiza el post.
- [ ] `PATCH /api/posts/:id` por un tercero devuelve 403.
- [ ] `DELETE /api/posts/:id` por el autor devuelve 204.
- [ ] `POST /api/posts/:id/like` da like; una segunda llamada lo quita.
- [ ] `GET /api/posts/:id/comments` devuelve los comentarios sin token.
- [ ] `POST /api/posts/:id/comments` crea un comentario y devuelve 201.
- [ ] `DELETE /api/comments/:id` por el autor del comentario devuelve 204.
- [ ] `DELETE /api/comments/:id` por el autor del post devuelve 204.
- [ ] `DELETE /api/comments/:id` por un admin devuelve 204.
- [ ] `DELETE /api/comments/:id` por un tercero devuelve 403.
- [ ] `POST /api/follows/:userId` sigue al usuario y devuelve 201.
- [ ] `POST /api/follows/:userId` sobre uno mismo devuelve 400.
- [ ] `DELETE /api/follows/:userId` deja de seguir y devuelve 204.
- [ ] `GET /api/follows/:userId` devuelve `{ following: true/false }`.
- [ ] `GET /api/users/:id/followers` devuelve la lista de seguidores sin token.
- [ ] `GET /api/users/:id/following` devuelve la lista de seguidos sin token.
- [ ] `GET /api/users/:id` (ruta de SPEC 05 migrada) sigue funcionando después de la migración.
- [ ] `npx expo export --platform android` y `--platform ios` compilan sin errores.
