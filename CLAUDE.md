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
- `app/(tabs)/_layout.tsx` define las cinco pestañas, en este orden: `inicio`, `biblioteca`, `retos`, `comunidad` y `perfil`. Su lista está en `TABS`, dentro de `src/components/TabBar.tsx`.
- Cada pestaña tiene su propio `_layout.tsx` con una pila (`SectionStack`), así que las pantallas internas se apilan dentro de la pestaña. Diario y Descubrir cuelgan de `inicio`, y la ficha del libro, de `biblioteca/[id]`.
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

- Todo el contenido de ejemplo sale de `src/data/sample.ts`. Las stores de Zustand (`src/store/`) existen, pero las pantallas aún no las usan.

## Backend

- **Base de datos:** Neon PostgreSQL. Proyecto `narrathia` con dos branches: `dev` (desarrollo) y `main` (producción).
- **Schema:** `db/schema.sql` — 19 tablas. Aplicado en ambos branches de Neon.
- **ORM:** Drizzle + `@neondatabase/serverless` (HTTP). Cliente en `src/db/client.ts`. La variable de entorno requerida es `DATABASE_URL`.
- **Scripts de base de datos:** `db/apply-schema.ts` para aplicar el schema; `db/verify.ts` para comprobar las tablas; `db/seed.ts` para insertar datos de prueba en `dev`.
- **Deploy:** Vercel. `DATABASE_URL` configurada en Vercel para cada entorno (Development → branch `dev`, Production → branch `main`).
- **Autenticación:** Clerk. Webhook en `api/webhooks/clerk.ts`; endpoint de usuario en `api/users.ts`.
- **Variables de entorno locales** (`.env.local`): `DATABASE_URL` (Neon dev), `NEON_BRANCH=dev` (guardia del seed).

## Pruebas

- Las pruebas de pantallas y navegación usan `renderRouter` de `expo-router/testing-library` sobre `./app`, y buscan por texto visible o por rol.
- En Testing Library v14, `render` y `fireEvent` son asíncronos, así que usa siempre `await`.
- Para cualquier cambio de comportamiento, escribe primero la prueba y comprueba que falla.

## Pendiente

- `LICENSE` es la licencia MIT de la plantilla de Expo, a nombre de Expo. No es la de Narrathia.
- El icono y la pantalla de inicio de la app siguen siendo los de la plantilla.
- Android declara permisos que la app no usa: `SYSTEM_ALERT_WINDOW` y almacenamiento externo.
