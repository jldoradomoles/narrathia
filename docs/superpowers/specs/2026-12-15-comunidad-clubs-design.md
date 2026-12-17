# Comunidad: foro y clubs de lectura

Fecha: 2026-12-15 · Estado: aprobado

## Intención

La pestaña «El Foro» pasa a ser «Comunidad» y reúne todo lo social de la app: el foro general de Narrathia y los clubs de lectura. Cada club tiene su propio muro de mensajes, separado del foro general.

## Alcance (opción B)

- Ver los clubs, unirse, salir y escribir en ellos.
- Crear clubs (nombre y descripción).
- **Fuera de alcance:** clubs privados con invitación o aprobación, editar o borrar clubs desde la app, gestionar miembros o libros del club, portada del club.

## Lo que verá la persona

- **Barra de pestañas:** la cuarta pestaña se llama «Comunidad» (mismo icono `chat`).
- **`comunidad/index`:** arriba, un selector de dos opciones **Foro | Clubs**. Se puede abrir en una parte con el parámetro `seccion=clubs` (por defecto, Foro).
  - **Foro:** la pantalla actual sin cambios (cabecera «El Foro de Narrathia», caja de mensaje, filtros por categoría, mensajes).
  - **Clubs:** «Mis clubs» (los clubs de los que soy miembro) y debajo «Descubrir clubs» (los demás). Cada tarjeta muestra nombre, descripción, número de miembros y el libro que leen ahora, si lo hay. Al final, un botón «Crear club».
- **`comunidad/nuevo-club`:** formulario con nombre (obligatorio) y descripción. Al crearlo, la persona queda como administradora y se abre la ficha del club.
- **`comunidad/club/[id]`:** cabecera con nombre, descripción, número de miembros y libro actual. Si no soy miembro, botón «Unirme». Si lo soy, caja de mensaje y la opción de salir del club. Debajo, el muro: mensajes del club con «me gusta», comentarios y borrar los propios. Sin categorías.
- Al tocar un mensaje del club se abre la conversación de siempre, `comunidad/[id]`.
- **Inicio:** «Club de lectura» abre `/comunidad?seccion=clubs`; «Comunidad lectora» abre `/comunidad`.

## API (`api/router.ts`)

- `GET /api/clubs`: cada club trae además `isMember` (según la sesión, si la hay) y `currentBook` (`club_books.is_current`), y admite `?mine=true` (solo los míos) y `?mine=false` (solo los que no son míos). Solo lista clubs públicos o de los que soy miembro.
- `GET /api/clubs/:id`: añade `memberCount`, `isMember`, `myRole` y `currentBook`. Un club no público solo lo ven sus miembros (404 si no).
- `POST /api/clubs`: valida el nombre (sin espacios sobrantes, con una longitud máxima) y la descripción, y cuenta contra un límite diario nuevo en `RATE_LIMITS` (`club-create`).
- Unirse y salir usan los endpoints que ya existen: `POST /api/clubs/:id/members` y `DELETE /api/clubs/:id/members/:userId`.
- **Privacidad de los mensajes:**
  - `GET /api/posts` sin `clubId` devuelve solo mensajes globales (`club_id IS NULL`); el parámetro `scope` deja de ser necesario.
  - `GET /api/posts?clubId=…`, `GET /api/posts/:id` y `GET /api/posts/:id/comments`: si el club no es público y quien pregunta no es miembro, 404.
  - Comentar o dar «me gusta» a un mensaje de un club no público también exige ser miembro.
- No hace falta migración: `posts.club_id`, `clubs`, `club_members` y `club_books` ya existen.

## App

- `src/api/clubs.ts`: `useClubs()` (mis clubs y los demás), `useClub(id)`, `useCreateClub()` y unirse o salir. Todo lo que cambie datos llama a `markDataChanged()`.
- `useForum` admite un club (`useForum({ clubId })`) para reutilizar paginación, publicar, «me gusta» y borrar. El muro del club reutiliza `Composer` y `PostCard` de `src/components/forum.tsx`.
- Los textos nuevos, en español.

## Approaches

1. **Selector Foro | Clubs dentro de la misma pantalla (elegida).** Una sola pestaña, el foro queda como está y los clubs se apilan en la misma pila de `comunidad`. Lo más cercano a lo que pediste y lo que menos toca la navegación.
2. **Pantalla de inicio de Comunidad con dos accesos (Foro y Clubs) que abren pantallas propias.** Un toque más para llegar al foro, que es lo que más se usa.
3. **Dos pestañas separadas.** La barra ya tiene cinco; descartada.

## Decisiones del constructor

- El diseño visual sigue el estilo de las pantallas existentes (cards, `Chip`, tokens de `@/theme`); no hay pantalla de clubs en `references/`.
- Longitudes máximas del nombre y la descripción y el límite diario de creación de clubs.
