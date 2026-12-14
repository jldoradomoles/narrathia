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
- `app/(tabs)/_layout.tsx` define las cinco pestañas, en este orden: `inicio`, `biblioteca`, `retos`, `comunidad` y `perfil`. Su lista está en `TABS`, dentro de `src/components/TabBar.tsx`.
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

- Las pantallas están pasando de los datos de ejemplo a la API. Perfil ya lee el usuario real con `useMe()` (`src/api/me.ts`), Descubrir lee géneros y libros del catálogo con `useGenres()` y `useBooks()` (`src/api/books.ts`), y Biblioteca (listas «Mis libros», «En lectura», «Leídos») y «Mis registros de lectura» (`biblioteca/registros`) leen la biblioteca del usuario con `useLibrary()` (`src/api/userBooks.ts`); cada entrada trae la reseña del propio usuario. La cuadrícula de géneros de Biblioteca es ilustración del diseño, no datos. El resto sigue sacando su contenido de `src/data/sample.ts`.
- El registro de lectura guarda con `useSaveReading` (`src/api/reading.ts`): pone el libro en la biblioteca del usuario (`finished` si tiene fecha de fin, `reading` si no) y crea o actualiza su reseña si eligió valoración. Los cinco niveles de «Mi valoración» son las notas 1–5 de `reviews` (`src/lib/ratingLevels.ts`). Las fechas se eligen con `DateField` (`@react-native-community/datetimepicker`); en las pruebas hay que simular ese módulo, como en `reading-log.test.tsx`.
- La ficha del libro (`biblioteca/[id]`) es mixta: si el id es de un libro de ejemplo usa `sample.ts` (Biblioteca y Diario aún enlazan a esos ids); si no, lo carga con `useBook(id)`. Quita esa rama cuando esas pantallas pasen a la API.
- Para leer de la API desde la app, usa `useApiGet<T>(path)` de `src/api/client.ts`: añade el token de Clerk, usa `EXPO_PUBLIC_API_URL` como base y devuelve `{ state: 'loading' | 'error' | 'ready', data?, reload }`. Crea un hook por recurso en `src/api/` (como `useMe`) en lugar de llamar a `fetch` desde las pantallas.
- El alta de libros (`inicio/nuevo-libro`) usa `useNewBook()` (`src/api/newBook.ts`): `POST /api/books` crea el libro con sus géneros, y `GET /api/books/isbn/:isbn` devuelve el libro del catálogo con ese ISBN o, si no está, lo que saben Google Books y Open Library (`api/_bookLookup.ts`; solo sale del servidor el ISBN). Los ISBN se guardan como ISBN-13; las reglas están en `api/_isbn.ts` y la app las reutiliza desde `src/lib/isbn.ts`. El escáner usa `CameraView` de `expo-camera`; en las pruebas hay que simular ese módulo, como en `add-book.test.tsx`.
- Las stores de Zustand (`src/store/`) existen, pero las pantallas aún no las usan.

## Backend

- **Solo app móvil:** nunca habrá versión web. `api/_cors.ts` solo admite `localhost`/`127.0.0.1`, para probar con Expo web en desarrollo.
- **API:** una única función de Vercel, `api/router.ts`. `vercel.json` reescribe `/api/:path*` a `/api/router?path=:path*`, y el router reparte por segmentos (`users/me`, `books/:id`, `clubs/:id/members`…). Un endpoint nuevo se añade ahí, no como archivo suelto en `api/` (un `api/[...path].ts` no lo enruta Vercel en un proyecto que no es Next.js). Los archivos de `api/` que empiezan por `_` son auxiliares: `_auth.ts` (`requireAuth`, verifica el token Bearer de Clerk), `_cors.ts` y `_emotions.ts`.
- **Base de datos:** Neon PostgreSQL. Proyecto `narrathia` con dos branches: `dev` (desarrollo, con datos de prueba) y `main` (producción, vacía).
- **Schema:** `db/schema.sql` — 19 tablas. Aplicado en ambos branches de Neon.
- **Acceso a datos:** el router usa SQL directo con `neon()` de `@neondatabase/serverless`. Hay un cliente Drizzle en `src/db/client.ts`, pero la API no lo usa.
- **Scripts de base de datos:** `db/apply-schema.ts` para aplicar el schema; `db/verify.ts` para comprobar las tablas; `db/seed.ts` para insertar datos de prueba en `dev`.
- **Deploy:** Vercel. Los despliegues **Preview** usan Neon `dev` y tienen `CLERK_SECRET_KEY`: son los que debe usar la app (`EXPO_PUBLIC_API_URL` apuntando al alias de rama `narrathia-git-<rama>-….vercel.app`). **Production** (`narrathia.vercel.app`) usa Neon `main` y no tiene `CLERK_SECRET_KEY`, así que los endpoints con sesión fallan ahí. El entorno Development solo se aplica con `vercel dev` en local.
- **Autenticación:** Clerk (`@clerk/expo` en la app, `@clerk/backend` en la API). Webhook en `api/webhooks/clerk.ts`.
- **Variables de entorno:**
  - App (`.env.local`): `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`.
  - API (Vercel): `DATABASE_URL`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`.
  - Scripts de `db/` (`.env.local`): `DATABASE_URL` (Neon dev), `NEON_BRANCH=dev` (guardia del seed).
- **Specs:** cada bloque de trabajo del backend tiene su spec en `specs/` (`01-neon-vercel-setup.md` … `09-api-endpoints-social.md`).

## Pruebas

- Las pruebas de pantallas y navegación usan `renderRouter` de `expo-router/testing-library` sobre `./app`, y buscan por texto visible o por rol.
- En Testing Library v14, `render` y `fireEvent` son asíncronos, así que usa siempre `await`.
- `jest.setup.ts` simula `@clerk/expo` con un usuario que ya ha iniciado sesión. Las pantallas que llaman a la API necesitan que la prueba sustituya `global.fetch` (y lo restaure después), como en `src/__tests__/navigation.test.tsx`.
- Para cualquier cambio de comportamiento, escribe primero la prueba y comprueba que falla.

## Pendiente

- `LICENSE` es la licencia MIT de la plantilla de Expo, a nombre de Expo. No es la de Narrathia.
- El icono y la pantalla de inicio de la app siguen siendo los de la plantilla.
- Android declara permisos que la app no usa: `SYSTEM_ALERT_WINDOW` y almacenamiento externo.
