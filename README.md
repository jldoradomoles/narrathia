# Narrathia

*Cada historia abre un mundo.*

Narrathia es una app móvil para Android e iOS con la que registrar y organizar lo que lees, ya sean libros o cómics. Incluye biblioteca personal, diario de lectura, descubrimiento de títulos y un perfil con nivel y logros. Más adelante tendrá retos, gamificación y una comunidad lectora.

> **Estado:** prototipo visual con backend conectado. Las pantallas siguen el diseño de `references/`, pero los datos que muestran todavía vienen de `src/data/sample.ts`. El schema de base de datos (Neon PostgreSQL, 19 tablas) y la autenticación con Clerk ya están integrados, pero las pantallas aún no los usan. No hay escaneo de ISBN y muchos botones todavía no hacen nada.

## Pantallas

La barra inferior tiene cinco pestañas: **Inicio**, **Mi biblioteca**, **Retos**, **Comunidad** y **Perfil**.

| Pantalla | Ruta | Qué muestra |
| --- | --- | --- |
| Inicio | `/inicio` | Logo y accesos a las áreas principales |
| Mi diario lector | `/inicio/diario` | Estadísticas del mes y entradas recientes |
| Glosario de Narrathia | `/inicio/glosario` | Vocabulario personal guardado en el móvil: buscar, favoritas y borrar |
| Añadir palabra | `/inicio/nueva-palabra` | Alta de una palabra, con búsqueda en el diccionario de la RAE |
| Buscar y registrar | `/inicio/descubrir` | Buscador, géneros populares, destacados y cómics |
| Mi biblioteca | `/biblioteca` | Géneros ilustrados, buscador y filtros por estado |
| Detalle del libro | `/biblioteca/[id]` | Portada, valoración, sinopsis y progreso |
| Retos | `/retos` | El reto anual, cinco retos mensuales y el ranking de Narras |
| Comunidad | `/comunidad` | Pantalla provisional («Muy pronto») |
| Mi perfil | `/perfil` | Avatar, nivel, estadísticas, gustos y favoritos |

## Tecnología

- [Expo](https://expo.dev) SDK 58, en flujo gestionado, con React Native 0.88 y React 19.
- Expo Router para la navegación basada en archivos.
- TypeScript en modo estricto.
- Zustand para el estado, todavía sin usar en las pantallas.
- Neon PostgreSQL como base de datos, con Drizzle + `@neondatabase/serverless` (HTTP) como ORM.
- Clerk para autenticación de usuarios.
- `react-native-svg`, `expo-linear-gradient` y `expo-image` para ilustraciones, degradados e imágenes.
- Fuentes Berkshire Swash (títulos de pantalla, a juego con el logo), Playfair Display (otros títulos) e Inter (texto), desde `@expo-google-fonts`.
- Jest con `jest-expo` y Testing Library para las pruebas.

## Requisitos

- Node.js 20 o superior y npm.
- Para probar en un móvil, la app de desarrollo de Narrathia (ver «Probar en un móvil»). Expo Go no sirve: el inicio de sesión con Google no vuelve a la app.
- La versión mínima de Android es la 10 (API 29).

## Puesta en marcha

```bash
npm install
npx expo start
```

Abre la app de desarrollo en el móvil (misma Wi‑Fi que el ordenador) o escanea el código QR desde ella.

## Probar en un móvil

La app usa una app de desarrollo propia (`expo-dev-client`) en lugar de Expo Go. En Expo Go, el inicio de sesión con Google se queda parado en la página de Google: Chrome no vuelve a la dirección `exp://…`. La app de desarrollo vuelve con `narrathia://`, que está en la lista de direcciones de vuelta de Clerk (**Native applications → Allowlist for mobile SSO redirect**, o `GET /v1/redirect_urls` de su API).

Se compila en la nube con EAS (proyecto `@joseldorado/narrathia`, perfiles en `eas.json`), sin Android Studio:

```bash
npx eas-cli login
npx eas-cli build --profile development --platform android
```

Al terminar da un enlace al APK: ábrelo en el móvil e instálalo. Después basta con `npx expo start` y abrir Narrathia en el móvil; el código se carga desde el ordenador y lee `EXPO_PUBLIC_…` de `.env.local`.

Solo hay que volver a compilar cuando cambian los módulos nativos o los plugins de `app.json`. En iOS hace falta una cuenta de desarrollador de Apple.

## Comandos

| Comando | Para qué |
| --- | --- |
| `npx expo start` | Arranca el servidor de desarrollo |
| `npm test` | Ejecuta las pruebas |
| `npx tsc --noEmit` | Comprueba los tipos |
| `npx expo-doctor` | Revisa dependencias y configuración |
| `npx expo export --platform android` | Genera el paquete de Android para comprobar que compila (lo mismo con `ios`) |
| `npx expo install <paquete>` | Instala una dependencia compatible con el SDK |

## Estructura

```
app/                      Rutas (Expo Router): cada archivo es una pantalla
  _layout.tsx             Carga de fuentes y pila raíz
  index.tsx               Redirige a /inicio
  (tabs)/                 Barra inferior y una pila por pestaña
    inicio/               Inicio, diario y descubrir
    biblioteca/           Biblioteca y detalle del libro
    retos/ comunidad/ perfil/
api/                      Rutas de Vercel (Node)
  users.ts                Endpoint de usuario
  webhooks/clerk.ts       Webhook de Clerk
db/                       Scripts de base de datos (Node, tsx)
  schema.sql              Definición de las 19 tablas
  apply-schema.ts         Aplica el schema en Neon
  verify.ts               Comprueba que las tablas existen
  seed.ts                 Inserta datos de prueba en dev (requiere NEON_BRANCH=dev)
src/
  components/             Barra inferior, pantalla base, iconos y piezas de interfaz
    art/                  Ilustraciones SVG del diseño
  data/sample.ts          Contenido de ejemplo (lo que usan las pantallas hoy)
  db/client.ts            Cliente Drizzle + Neon
  store/                  Stores de Zustand (libros y diario)
  theme/                  Colores, fuentes y espaciado
  types/                  Tipos del dominio
  __tests__/              Pruebas de navegación y pantallas
assets/images/            Iconos y logos de la app
references/               Descripción del proyecto y diseño (HTML y resumen)
specs/                    Especificaciones de cada fase del proyecto
```

## Diseño

El diseño de referencia está en `references/Narrathia App Móvil.html`, y su resumen, con paleta, tipografía e incoherencias detectadas, en `references/Narrathia — Resumen del diseño de la app móvil.md`. Los colores y las fuentes de la app salen de `src/theme/`.

## Licencia

Pendiente de decidir. El archivo `LICENSE` actual es el de la plantilla de Expo y no se aplica a Narrathia.
