# CLAUDE.md

Guía para trabajar en Narrathia, una app móvil de seguimiento de lecturas (libros y cómics) para Android e iOS, hecha con Expo y React Native. Para qué es la app y cómo arrancarla, mira `README.md`.

## Idioma

- Toda la interfaz de la app está en español. Los textos nuevos también.
- El código, los nombres de archivos y los mensajes de commit van en inglés.

## Comandos

```bash
npm test                                  # pruebas (Jest + jest-expo)
npx tsc --noEmit                          # tipos
npx expo-doctor                           # dependencias y configuración
npx expo export --platform android --output-dir <carpeta temporal>   # comprueba que compila (también ios)
npx expo install <paquete>                # instalar dependencias (nunca npm install <paquete>)
```

Antes de dar una tarea por terminada, ejecuta las pruebas, `tsc` y los dos `expo export`. Que pasen las pruebas o que arranque Metro no garantiza que el paquete se genere: ya ha pasado que la app no compilaba con todas las pruebas en verde. Saca la salida de `expo export` fuera del repositorio.

No hay ESLint configurado, así que `npx expo lint` (que menciona `AGENTS.md`) no funciona todavía.

## Estructura y rutas

- Las rutas viven en `app/`, en la raíz, **no** en `src/app/` como dice `AGENTS.md`. Todo lo que no sea una ruta va en `src/`.
- `app/index.tsx` redirige a `/inicio`.
- `app/_layout.tsx` envuelve la app en `ClerkProvider` (con la caché de tokens en `expo-secure-store`) y carga las fuentes.
- `app/(auth)/` tiene `sign-in`, `sign-up`, `sso-callback` y `onboarding`. `app/(tabs)/_layout.tsx` manda a `/(auth)/sign-in` a quien no ha iniciado sesión, y a `/(auth)/onboarding` a quien sí la tiene pero aún no tiene perfil en la API (`GET /api/users/me` → 404; lo hace `useOnboardingRedirect`).
- `app/(tabs)/_layout.tsx` define las cinco pestañas, en este orden: `inicio`, `biblioteca`, `retos`, `comunidad` (con la etiqueta «Comunidad») y `perfil`. Su lista está en `TABS`, dentro de `src/components/TabBar.tsx`.
- Cada pestaña tiene su propio `_layout.tsx` con una pila (`SectionStack`), así que las pantallas internas se apilan dentro de la pestaña. Diario, Descubrir y el alta de libros (`inicio/nuevo-libro`, enlazada desde Descubrir) cuelgan de `inicio`; la ficha del libro es `biblioteca/[id]` (`[id]/index.tsx`) y su registro de lectura, `biblioteca/[id]/registro` (con `from=registros` vuelve a la lista de registros en lugar de a la ficha). Para volver del registro a la ficha se usa `router.dismissTo`: `router.back()` puede acabar en la lista de Biblioteca, que es la ruta inicial de la pila.
- Usa el alias `@/` para importar desde `src/` (por ejemplo `@/theme`).

## Particularidades de esta versión de Expo (SDK 58)

- Importa `Tabs` desde `expo-router/js-tabs`; el de `expo-router` está obsoleto. La barra personalizada recibe `emitter` y `navigateToTab`, no `navigation`.
- Los tipos de las rutas (`.expo/types/router.d.ts`) se regeneran al arrancar `npx expo start`. Si `tsc` rechaza una ruta nueva, arranca el servidor un momento y vuelve a comprobar.
- Las sombras se escriben con `boxShadow`; usa los tokens `Shadows` de `@/theme` (`Shadows.card` para cards, junto a `borderWidth: 1` y `Colors.cardBorder`; `Shadows.raised` para botones granates). Los radios salen de `Radius` (`sm`, `md`, `lg`, `pill`).
- Las fuentes se cargan en `app/_layout.tsx`, y sus nombres están en `Fonts` (`@/theme`). Para cambiar de peso hay que cambiar de familia (`Fonts.sansSemiBold`), no usar `fontWeight`.
- Antes de usar cualquier API de Expo, consulta la documentación de la versión 58. Las APIs cambian entre versiones.

## Diseño

- La fuente de verdad visual es `references/Narrathia App Móvil.html`, y su resumen está en el `.md` de la misma carpeta. Al crear o cambiar una pantalla, copia medidas, colores y trazados SVG de ese HTML.
- Usa siempre los tokens de `src/theme/` (`Colors`, `Fonts`, `Spacing`) y evita los colores sueltos.
- Reutiliza las piezas de `src/components/ui.tsx` (`ScreenHeader`, `Card`, `Chip`, `Stars`, `Cover`, `CircleButton`, `ComingSoon`…), `Screen` y `Icon`.
- Los textos deben tener al menos 10 px.
- Las comillas decorativas de citas y frases se dibujan siempre con `QuoteMark` de `ui.tsx` (`<QuoteMark />` para abrir, `<QuoteMark close />` para cerrar), nunca con caracteres de texto ni con otros SVG.

## Datos

- Las pantallas están pasando de los datos de ejemplo a la API. Perfil ya lee el usuario real con `useMe()` (`src/api/me.ts`), Descubrir lee géneros y libros del catálogo con `useGenres()` y `useBooks()` (`src/api/books.ts`), y Biblioteca (listas «Deseos lectores» —los libros con estado `want`—, «En lectura», «Leídos») y «Mis registros de lectura» (`biblioteca/registros`) leen la biblioteca del usuario con `useLibrary()` (`src/api/userBooks.ts`); cada entrada trae la reseña del propio usuario. La cuadrícula de géneros de Biblioteca filtra la biblioteca por los géneros de cada libro (`book.genres`, slugs de `genres`); cada tarjeta agrupa varios slugs según `GENRE_SLUGS` en `app/(tabs)/biblioteca/index.tsx`. «Mi diario lector» (`inicio/diario`) lee cada mes con `useDiaryMonth(month)` (`src/api/diary.ts`; meses `YYYY-MM` con `src/lib/diaryMonth.ts`): libros terminados, sus páginas y días leyendo, del mes y acumulados, y las opiniones del mes. El resto sigue sacando su contenido de `src/data/sample.ts`.
- El registro de lectura guarda con `useSaveReading` (`src/api/reading.ts`) en una sola petición (`PUT /api/reading/:bookId`): pone el libro en la biblioteca del usuario (`finished` si tiene fecha de fin, `reading` si no) y crea o actualiza su reseña si eligió valoración. Los cinco niveles de «Mi valoración» son las notas 1–5 de `reviews` (`src/lib/ratingLevels.ts`). Las fechas se eligen con `DateField` (`@react-native-community/datetimepicker`); en las pruebas hay que simular ese módulo, como en `reading-log.test.tsx`.
- La ficha del libro (`biblioteca/[id]`) es mixta: si el id es de un libro de ejemplo usa `sample.ts` (Biblioteca aún enlaza a esos ids); si no, lo carga con `useBook(id)`. Quita esa rama cuando esas pantallas pasen a la API.
- Para leer de la API desde la app, usa `useApiGet<T>(path)` de `src/api/client.ts` (o `useApiLoad(key, load)` si hacen falta varias peticiones, como `useLibrary`, que lee la biblioteca entera de 50 en 50): añade el token de Clerk, usa `EXPO_PUBLIC_API_URL` como base y devuelve `{ state: 'loading' | 'error' | 'ready', data?, reload }`. Crea un hook por recurso en `src/api/` (como `useMe`) en lugar de llamar a `fetch` desde las pantallas.
- El alta de libros (`inicio/nuevo-libro`) usa `useNewBook()` (`src/api/newBook.ts`): `POST /api/books` crea el libro con sus géneros, y `GET /api/books/isbn/:isbn` devuelve el libro del catálogo con ese ISBN o, si no está, lo que saben Google Books y Open Library (`api/_bookLookup.ts`; solo sale del servidor el ISBN). Los ISBN se guardan como ISBN-13; las reglas están en `api/_isbn.ts` y la app las reutiliza desde `src/lib/isbn.ts`. El escáner usa `CameraView` de `expo-camera`; en las pruebas hay que simular ese módulo, como en `add-book.test.tsx`.
- `useRefreshOnFocus(refresh)` vuelve a pedir los datos al volver a una pantalla solo si la app cambió datos (`markDataChanged()` de `src/lib/dataVersion.ts`) o si tienen más de un minuto. Cualquier acción que cambie datos del usuario debe llamar a `markDataChanged()` (ya lo hacen `useSaveReading`, `useBookEntry` y `useNewBook`).
- La pestaña `comunidad` es «Comunidad»: `comunidad/index.tsx` tiene un selector Foro | Clubs (el parámetro `seccion=clubs` abre los clubs; «Club de lectura» de Inicio enlaza así). Foro es `ForumFeed` (`src/components/ForumFeed.tsx`) sobre `useForum({ category })` (`src/api/forum.ts`; publica, da «me gusta» y borra los mensajes propios; los mensajes llevan un título opcional de hasta 120 caracteres, `posts.title`, que el `Composer` pide solo con `titlePlaceholder`: en el foro y en los clubs, no en los comentarios); Clubs es `ClubList` («Mis clubs» y «Descubrir clubs», con `useClubs(mine)` de `src/api/clubs.ts`). `comunidad/club/[id]` es la ficha del club (`useClub`: unirse y salir) con su muro, que es el mismo `ForumFeed` con `clubId` y sin categorías; solo los miembros escriben. `comunidad/nuevo-club` crea clubs (`useCreateClub`; quien lo crea queda de administrador) y `comunidad/club/[id]/editar` los edita (`useEditClub`; el botón «Editar club» solo lo ven los administradores). Las dos pantallas usan `ClubForm` (`src/components/ClubForm.tsx`). El emblema de un club es una de las 8 ilustraciones de géneros (`src/lib/clubEmblems.ts`, sobre `GENRE_ART`), guardada en `clubs.cover_url` como `preset:<clave>`; `ClubEmblem` lo dibuja, con el icono de personas si no hay emblema. El administrador elige el libro del club en `comunidad/club/[id]/libro` (buscador del catálogo con `useBooks`; `useSetClubBook`), y la ficha muestra «Leyendo ahora» y los 5 últimos «Libros leídos en el club» (`useClubHistory`, entradas de `club_books` con `is_current = false`; el mes sale de `formatClubMonth` en `src/lib/clubDate.ts`). `comunidad/[id]` es la conversación de un mensaje, del foro o de un club, con sus comentarios (`usePostThread`). Las piezas visuales están en `src/components/forum.tsx`. Las categorías (`recomendaciones`, `preguntas`, `varios`) son `posts.category`; un mensaje sin filtro elegido se publica en `varios`. Los mensajes de un club son `posts` con `club_id`; los del foro global, con `club_id` nulo.
- La pestaña `retos` tiene un selector Retos | Ranking (`seccion=ranking` abre el ranking). Retos es `ChallengeBoard` (`src/components/ChallengeBoard.tsx`) sobre `useChallengeBoard()` (`src/api/challenges.ts`), con los chips «Para todos», «Lectores expertos», «Club de lectura» y «De la comunidad» (`challenges.audience`: `todos`, `expertos`, `club`, `comunidad`). En «De la comunidad», «Crear reto» abre `retos/nuevo` (`useCreateChallenge`): retos públicos de «Libros de un género» (1–3 géneros, objetivo 1–50) o «Géneros distintos» (2–20) que duran 1, 2 o 3 meses; las reglas son las de la API (`src/lib/userChallenges.ts` reexporta `api/_challenges.ts`). Quien lo crea lo puede borrar desde la ficha (`useDeleteChallenge`). `retos/[id]` es la ficha del reto (`useChallenge`); en los retos manuales el lector elige entre sus libros leídos los que lo cumplen (`useChallengeBooks`). Ranking es `Ranking` (`src/components/Ranking.tsx`) con `useRanking(scope)`: General, Mi grupo (quienes comparten algún club con el lector) y Mensual. Las ilustraciones de los retos, la moneda «N» y la corona son SVG de `src/components/art/ChallengeArt.tsx` (`art` del reto). La tarjeta «Mis retos» de Perfil aún lee `user-challenges?status=active`, que ya no se rellena desde la pestaña.
- Las stores de Zustand (`src/store/`) existen, pero las pantallas aún no las usan.

## Backend

- **Solo app móvil:** nunca habrá versión web. `api/_cors.ts` solo admite `localhost`/`127.0.0.1`, para probar con Expo web en desarrollo.
- **API:** una única función de Vercel, `api/router.ts`. `vercel.json` reescribe `/api/:path*` a `/api/router?path=:path*`, y el router reparte por segmentos (`users/me`, `books/:id`, `clubs/:id/members`…). Un endpoint nuevo se añade ahí, no como archivo suelto en `api/` (un `api/[...path].ts` no lo enruta Vercel en un proyecto que no es Next.js). Los archivos de `api/` que empiezan por `_` son auxiliares: `_auth.ts` (`requireAuth`, verifica el token Bearer de Clerk), `_cors.ts` y `_emotions.ts`.
- **Base de datos:** Neon PostgreSQL. Proyecto `narrathia` con dos branches: `dev` (desarrollo, con datos de prueba) y `main` (producción, vacía).
- **Schema:** `db/schema.sql` — 21 tablas. Crea la base de datos desde cero; los cambios posteriores van en `db/migrations/` (ver abajo).
- **Acceso a datos:** el router usa SQL directo con `neon()` de `@neondatabase/serverless`. Hay un cliente Drizzle en `src/db/client.ts`, pero la API no lo usa.
- **Scripts de base de datos:** `db/apply-schema.ts` para aplicar el schema; `db/verify.ts` para comprobar las tablas; `db/seed.ts` para insertar datos de prueba en `dev`.
- **Migraciones:** `db/schema.sql` no se puede volver a aplicar sobre una base de datos que ya existe. Los cambios van en `db/migrations/NNN-nombre.sql` (que se pueda aplicar más de una vez, con `IF NOT EXISTS`) y también en `schema.sql`. Se aplican con `npx tsx db/apply-migration.ts db/migrations/<archivo>.sql` contra la rama a la que apunte `DATABASE_URL` en `.env.local`. **`db/migrations/README.md` dice qué migraciones faltan en cada rama**: ahora `001` a `004` están aplicadas en `dev` y en `main`; `005` (retos de la comunidad) solo en `dev`. Una migración nueva debe aplicarse en `main` antes de desplegar en producción la API que la use. Agrupa en una sola migración los cambios de base de datos de un mismo bloque de trabajo.
- **Caché:** `GET /api/genres` y `GET /api/books` mandan `Cache-Control` para que la CDN de Vercel comparta la respuesta (un día los géneros, un minuto el catálogo). Pon esa cabecera solo en respuestas que no dependan de quién pregunta.
- **Búsqueda por ISBN:** `GET /api/books/isbn/:isbn` guarda en `isbn_lookups` lo que contestan Google Books y Open Library (30 días si lo conocían, un día si no; no guarda nada si no se pudo preguntar). Con `GOOGLE_BOOKS_API_KEY` en Vercel, Google se consulta con esa clave.
- **Límites de uso:** `api/_rateLimit.ts` (`RATE_LIMITS`): 100 búsquedas externas de ISBN por hora, 30 altas de libros, 50 mensajes y 200 comentarios del foro y 5 clubs nuevos al día por persona; pasado el límite la API responde 429. Los cuenta la tabla `api_rate_limits`.
- **Clubs y privacidad:** `GET /api/posts` sin `clubId` devuelve solo mensajes globales. Los mensajes, comentarios y «me gusta» de un club no público solo los ven y usan sus miembros (`canSeeClub` en `api/router.ts`; si no, 404). `GET /api/clubs` lista los clubs públicos y los propios, con `isMember`, `currentBook` y el filtro `mine`. Por ahora todos los clubs se crean públicos. `POST /api/clubs` y `PATCH /api/clubs/:id` (creador o administrador) validan lo mismo (`clubFields`): nombre de 1 a 80 caracteres, descripción de hasta 500 (vacía = `null`) y emblema `null` o `preset:<clave>` de `api/_clubEmblems.ts` (la app tiene la misma lista; una prueba comprueba que coinciden). `PATCH` responde con la ficha completa, igual que `GET`. `PUT /api/clubs/:id/current-book` `{ bookId | null }` (solo administradores, `isClubAdmin`) cierra en una transacción el libro actual (`end_date` = hoy) y abre el nuevo (`start_date` = hoy); si ya era el actual no cambia nada. Añadir libros al club (`POST /api/clubs/:id/books`) también es solo para administradores.
- **Diario lector:** `GET /api/diary/summary?month=YYYY-MM&today=YYYY-MM-DD` (400 si no son válidos). `today` es el día de la app, para que «hoy» siga la zona horaria del lector y no la UTC de la base de datos; sin él se usa `CURRENT_DATE`. Libros leídos: `user_books` `finished` con `end_date` en el mes (total: hasta el último día del mes); páginas: suma de `books.page_count` de esos libros (nulo = 0); días leyendo: días distintos de `[start_date, end_date]` de los terminados y `[start_date, today]` de los que están en lectura, hasta `today`. Las opiniones del mes son las reseñas cuya fecha (`user_books.end_date`, o el día de `reviews.updated_at`) cae en el mes. Sin `Cache-Control`: depende del usuario.
- **Retos:** `GET /api/challenge-board?today=YYYY-MM-DD` devuelve los retos con `audience` (los demás de `challenges` no salen en la pestaña) y el progreso del lector, calculado con sus datos por `challengeProgress` (`api/_challenges.ts`) según `type`: `new_genre`, `genre_books` (`genre_slugs`), `books_count`, `pages_count`, `genre_variety`, `reviews_count`, `club_books`, `club_posts` y `manual` (cuenta `challenge_books`). Los retos `is_monthly` solo cuentan el mes de `today` y se completan una vez por mes (`user_challenges.period` = `YYYY-MM`; vacío en los demás). Al leerlo, el endpoint registra como completados en `user_challenges` los que acaban de llegar al objetivo. `GET /api/challenge-board/:id` añade los libros elegidos; `POST /api/challenge-board/:id/books` `{ bookId }` y `DELETE …/books/:bookId` los cambian (solo retos manuales y libros `finished` del lector; en los mensuales, terminados ese mes). Los retos de la pestaña se crean en la migración `004` (y en `schema.sql`); `db/seed.ts` los vuelve a insertar tras vaciar las tablas.
- **Retos de la comunidad:** `POST /api/challenge-board?today=` `{ title, description, type, targetValue, genreSlugs, months }` crea un reto público (`audience = 'comunidad'`, `is_system = false`) validado por `validateUserChallenge`; cuenta lo leído de `starts_on` (`today`) a `ends_on` (`userChallengeEnd`, ambos incluidos) y da `userChallengeReward` Narras (1 por cada 5 del objetivo, mínimo 1). Si no trae descripción, se genera con `userChallengeDescription`. Máximo uno por persona y mes natural (429; los cuenta `created_by`/`created_at`). El tablero no muestra los que ya terminaron (`ends_on` < `today`). `DELETE /api/challenge-board/:id`: el creador, mientras nadie más lo haya completado (409), o un administrador; los retos de Narrathia no se borran por aquí (403).
- **Ranking de Narras:** `GET /api/ranking?scope=general|group|monthly[&month=YYYY-MM]` suma, sin tabla propia, las `narra_quantity` de los retos completados (por `completed_at`), 1 por libro terminado (por `end_date`) y 1 por día con algún mensaje o comentario (foro o clubs). Devuelve los 20 primeros y al lector, esté donde esté. Si cambian los puntos, cambia también `HOW_TO_EARN` en `Ranking.tsx`. Sin `Cache-Control`.
- **Registro de lectura:** `PUT /api/reading/:bookId` guarda en una transacción la entrada de la biblioteca (`finished` con fecha de fin, `reading` sin ella) y, si hay valoración, la reseña del usuario (crea o actualiza).
- **Nota media:** el trigger `sync_book_rating` suma y resta la nota en `books.rating_sum` / `rating_count` en lugar de releer todas las reseñas.
- **Deploy:** Vercel. Los despliegues **Preview** usan Neon `dev` y tienen `CLERK_SECRET_KEY`: son los que debe usar la app (`EXPO_PUBLIC_API_URL` apuntando al alias de rama `narrathia-git-<rama>-….vercel.app`). **Production** (`narrathia.vercel.app`) usa Neon `main` y no tiene `CLERK_SECRET_KEY`, así que los endpoints con sesión fallan ahí. El entorno Development solo se aplica con `vercel dev` en local.
- **Autenticación:** Clerk (`@clerk/expo` en la app, `@clerk/backend` en la API). Webhook en `api/webhooks/clerk.ts`.
- **Variables de entorno:**
  - App (`.env.local`): `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`.
  - API (Vercel): `DATABASE_URL`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`, `GOOGLE_BOOKS_API_KEY` (opcional, sin ella Google Books usa una cuota compartida pequeña).
  - Scripts de `db/` (`.env.local`): `DATABASE_URL` (Neon dev), `NEON_BRANCH=dev` (guardia del seed).
- **Specs:** cada bloque de trabajo del backend tiene su spec en `specs/` (`01-neon-vercel-setup.md` … `12-retos-y-ranking.md`; la 11 está reservada para la subida de avatar).

## Pruebas

- Las pruebas de pantallas y navegación usan `renderRouter` de `expo-router/testing-library` sobre `./app`, y buscan por texto visible o por rol.
- En Testing Library v14, `render` y `fireEvent` son asíncronos, así que usa siempre `await`.
- `jest.setup.ts` simula `@clerk/expo` con un usuario que ya ha iniciado sesión. Las pantallas que llaman a la API necesitan que la prueba sustituya `global.fetch` (y lo restaure después), como en `src/__tests__/navigation.test.tsx`.
- Para cualquier cambio de comportamiento, escribe primero la prueba y comprueba que falla.

## Pendiente

- `LICENSE` es la licencia MIT de la plantilla de Expo, a nombre de Expo. No es la de Narrathia.
- El icono y la pantalla de inicio de la app siguen siendo los de la plantilla.
- Android declara permisos que la app no usa: `SYSTEM_ALERT_WINDOW` y almacenamiento externo.
