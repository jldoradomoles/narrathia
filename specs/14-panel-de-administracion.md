# SPEC 14 — Panel de administración

**Estado:** implementado; migración `008-admin.sql` aplicada en `dev`, pendiente en `main`
**Fecha:** 2026-12-17
**Depende de:** SPEC 09 (foro), SPEC 11 (subida de imágenes), SPEC 12 (retos), SPEC 13 (importar libros)
**Objetivo:** Que los usuarios con `users.role = 'admin'` puedan moderar la comunidad y mantener el catálogo desde la propia app.

---

## Por qué

El foro, los clubs y los retos de la comunidad ya están abiertos a todos, y el catálogo crece con libros importados del Excel, muchos sin portada, páginas, editorial o sinopsis. Hoy un administrador solo puede actuar desde la base de datos.

## Objetivos

- Borrar mensajes y comentarios del foro y de los clubs.
- Borrar retos de la comunidad.
- Banear usuarios en **modo solo lectura** y quitarles el baneo.
- Encontrar libros incompletos y editarlos (portada, datos, géneros).
- Dejar constancia de cada acción de administración.

## Fuera de alcance (por ahora)

- Denuncias de usuarios (otra spec).
- Gestionar clubs desde el panel.
- Dar o quitar el rol de administrador (se sigue haciendo en la base de datos).
- Bloqueo total o baneo en Clerk.

## Enfoques considerados

1. **Panel dentro de la app, con rutas `/api/admin/...` propias (elegido).** Todo en un sitio, comprobación de rol en un solo helper y registro de acciones sin tocar los endpoints de siempre.
2. **Reutilizar los endpoints existentes y añadir botones de borrar en las pantallas normales.** Menos código, pero no da listados globales ni registro, y mezcla la moderación con la experiencia normal.
3. **Panel web aparte.** Descartado: la app es solo móvil (`api/_cors.ts`).

## Modelo de datos (migración `008-admin.sql`, también en `schema.sql`)

- `users.banned_at TIMESTAMPTZ` (nulo = no baneado) y `users.ban_reason TEXT`.
- `admin_actions (id UUID, admin_id UUID REFERENCES users ON DELETE SET NULL, action TEXT, target_type TEXT, target_id TEXT, details JSONB, created_at TIMESTAMPTZ DEFAULT now())`, con índice por `created_at DESC`.
  - `action`: `delete_post`, `delete_comment`, `delete_challenge`, `ban_user`, `unban_user`, `edit_book`.
  - `details`: lo necesario para entender la acción sin el objeto borrado (p. ej. título o inicio del texto y autor; campos cambiados del libro; motivo del baneo).

## Baneo en modo solo lectura

Un usuario con `banned_at` no nulo sigue iniciando sesión y leyendo, pero la API responde **403 `{ error: 'banned' }`** en:

- `POST /api/posts`, `PATCH /api/posts/:id`, `POST /api/posts/:id/comments`, `PATCH /api/comments/:id`
- `POST /api/clubs`, `PATCH /api/clubs/:id`
- `POST /api/challenge-board`
- `POST /api/books`, `POST /api/books/:id/isbn`
- `POST /api/uploads`

Sigue pudiendo: registrar lecturas y reseñas propias (son su biblioteca), dar «me gusta», unirse y salir de clubs, borrar lo suyo y editar su perfil (salvo subir una foto nueva, por `uploads`).

Reglas: un administrador no puede banearse a sí mismo ni banear a otro administrador (400 y 403).

En la app, `useMe()` expone `role` y `bannedAt`. Si `bannedAt` no es nulo, Perfil muestra un aviso «Tu cuenta está en modo solo lectura» (con el motivo si lo hay), y los formularios que reciben 403 muestran ese mismo mensaje en lugar del error genérico.

## API (`api/router.ts`, rama `admin`)

Todas exigen sesión y `role = 'admin'` (helper `requireAdmin`: 401 sin sesión, 403 si no es administrador). Sin `Cache-Control`. Cada acción que cambia datos inserta una fila en `admin_actions` en la misma transacción.

| Método y ruta | Qué hace |
|---|---|
| `GET /api/admin/posts?q=&limit=&offset=` | Mensajes del foro y de los clubs, los más recientes primero, con autor, club (nombre) y número de comentarios. `q` busca en título, texto y usuario. |
| `DELETE /api/admin/posts/:id` | Borra el mensaje (con sus comentarios) y su imagen del Blob. |
| `GET /api/admin/comments?q=&limit=&offset=` | Comentarios recientes con autor y título o inicio del mensaje. |
| `DELETE /api/admin/comments/:id` | Borra el comentario. |
| `GET /api/admin/challenges?q=&limit=&offset=` | Retos de la comunidad (`audience = 'comunidad'`), también los ya terminados, con creador y cuántos lo completaron. |
| `DELETE /api/admin/challenges/:id` | Borra un reto de la comunidad y su imagen. 403 si es de Narrathia (`is_system`). |
| `GET /api/admin/users?q=&banned=1&limit=&offset=` | Usuarios por nombre o usuario; `banned=1` solo los baneados. |
| `GET /api/admin/users/:id` | Ficha: datos, rol, `bannedAt`, `banReason`, fecha de alta y recuentos (mensajes, comentarios, libros leídos, clubs, retos creados). |
| `PUT /api/admin/users/:id/ban` `{ reason? }` | Banea (motivo de hasta 300 caracteres). Si ya lo estaba, actualiza el motivo. |
| `DELETE /api/admin/users/:id/ban` | Quita el baneo. |
| `GET /api/admin/books?missing=&q=&limit=&offset=` | Libros del catálogo. `missing`: `any`, `cover`, `pages`, `synopsis`, `publisher`, `genres`, `isbn`. Cada libro trae la lista `missing` de lo que le falta. |
| `PATCH /api/admin/books/:id` | Edita `title`, `author`, `type`, `isbn`, `synopsis`, `coverUrl`, `pageCount`, `publisher`, `publishedDate`, `language` y `genres` (slugs, hasta 5, como en `POST /api/books`). Solo los campos enviados. Valida igual que `POST /api/books` (ISBN con `normalizeIsbn`, 409 si otro libro lo tiene; portada `https://` o subida a `book-cover/`). Borra del Blob la portada subida que se sustituye. Responde con la ficha completa. |
| `GET /api/admin/actions?limit=&offset=` | Historial de acciones, con el administrador que las hizo. |

## App

- **Entrada:** en Perfil, solo si `me.role === 'admin'`, una tarjeta «Panel de administración» que abre `perfil/admin`.
- **Rutas** (pila de la pestaña `perfil`):
  - `perfil/admin/index.tsx`: menú con «Mensajes y comentarios», «Retos de la comunidad», «Usuarios», «Libros» e «Historial».
  - `perfil/admin/contenido.tsx`: selector Mensajes | Comentarios, buscador, lista con botón «Borrar» (con `confirmAction`).
  - `perfil/admin/retos.tsx`: lista con buscador y «Borrar».
  - `perfil/admin/usuarios/index.tsx` y `perfil/admin/usuarios/[id].tsx`: buscador, filtro «Solo baneados» y ficha con «Banear» (motivo opcional) o «Quitar baneo».
  - `perfil/admin/libros/index.tsx` y `perfil/admin/libros/[id].tsx`: chips de lo que falta (Todo, Sin portada, Sin páginas, Sin sinopsis, Sin editorial, Sin género, Sin ISBN), buscador y formulario de edición con «Cambiar portada» (`ImagePickerButton` `kind="book-cover"`, subida al guardar con `useUploadImage`), campos de texto y géneros (chips de `useGenres`).
  - `perfil/admin/historial.tsx`: lista de acciones.
- Todas las pantallas del panel comprueban `useMe()`. Si el usuario no es administrador, muestran «No tienes acceso a esta sección».
- **Hooks:** `src/api/admin.ts` (`useAdminPosts`, `useAdminComments`, `useAdminChallenges`, `useAdminUsers`, `useAdminUser`, `useAdminBooks`, `useAdminActions` y las acciones). Cada acción llama a `markDataChanged()`.
- **Diseño:** tokens de `@/theme` y piezas de `ui.tsx` (`ScreenHeader`, `Card`, `Chip`, `Cover`). El HTML de referencia no tiene estas pantallas, así que siguen el estilo de «Editar perfil» y de las listas del foro.

## Pruebas

- API (`src/__tests__/api-admin.test.ts`, con el `mockSql` de `api-forum.test.ts`): 401/403 por rol, cada listado y acción, registro en `admin_actions`, reglas del baneo y 403 `banned` en los endpoints de escritura.
- Pantallas (`src/__tests__/admin.test.tsx`, con `renderRouter`): la entrada solo aparece a administradores, acceso denegado, borrar un mensaje, banear y editar un libro.

## Despliegue

Aplicar `008-admin.sql` en `dev` y, antes de desplegar en producción, en `main`; actualizar `db/migrations/README.md`. Para tener un administrador: `UPDATE users SET role = 'admin' WHERE username = '…'`.

## Decisiones que quedan al implementador

- Paginación de los listados (20 por página, con «Cargar más»).
- Textos exactos de los botones y confirmaciones.
