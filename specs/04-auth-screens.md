# SPEC 04 — Pantallas de autenticación

**Estado:** implementado  
**Fecha:** 2026-12-04  
**Depende de:** SPEC 02  
**Objetivo:** Crear las pantallas de acceso, registro y onboarding con `@clerk/expo`, añadir soporte de Google OAuth y proteger las rutas de las pestañas para que redirijan al login cuando no hay sesión activa.

---

## Alcance

### Dentro de esta spec

- Configurar las variables de entorno de Clerk en `.env.local` y en Vercel.
- Activar Google OAuth en el panel de Clerk.
- Grupo de rutas `app/(auth)/` con tres pantallas: `sign-in`, `sign-up`, `onboarding`.
- Métodos de autenticación: email + contraseña y Google OAuth.
- Protección de rutas: `app/(tabs)/_layout.tsx` redirige a `/(auth)/sign-in` si no hay sesión activa.
- La pantalla de onboarding recoge `username` y `display_name` y llama a `POST /api/users` para crear la fila en Neon. Se aplica tanto a registros con email como con Google.

### Fuera de esta spec

- Apple Sign In (requiere macOS o cuenta de Apple Developer; se añade en una spec posterior).
- Edición de perfil (spec separada junto con la pantalla de Perfil real).
- Recuperación de contraseña (delegada al flujo nativo de Clerk, sin pantalla propia).
- Row Level Security en Neon.
- `ClerkProvider` y `tokenCache`: ya están configurados en `app/_layout.tsx` como parte de SPEC 02.

---

## Modelo de datos

No se introducen tablas nuevas. La tabla `users` ya existe con `clerk_id TEXT NOT NULL UNIQUE` y se crea durante el onboarding mediante `POST /api/users` (implementado en SPEC 02). El schema no se modifica.

---

## Plan de implementación

### 1. Configurar variables de entorno

En `.env.local` (ya ignorado por `.gitignore`):

```
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
CLERK_WEBHOOK_SECRET=whsec_...
```

Las claves se obtienen del panel de Clerk: **API Keys** para `Publishable Key` y `Secret Key`, y **Webhooks → endpoint → Signing Secret** para `CLERK_WEBHOOK_SECRET`.

En Vercel, añadir las tres variables para los entornos Development (claves de test) y Production (claves de producción).

### 2. Activar Google OAuth en el panel de Clerk

En **User & Authentication → Social Connections**:

- Activar Google.
- Para esta spec son suficientes las credenciales de desarrollo compartidas que Clerk ofrece por defecto. Las credenciales propias de Google Cloud se configuran antes del lanzamiento a producción.

### 3. Verificar dependencias de OAuth

Comprobar que `expo-web-browser` está instalado (lo usa Clerk para el flujo OAuth):

```bash
npx expo install expo-web-browser
```

Si ya está en `package.json` (instalado como parte de SPEC 02), este paso no cambia nada.

### 4. Crear el grupo de rutas `app/(auth)/`

Estructura de archivos nuevos:

```
app/(auth)/
  _layout.tsx        — stack sin cabecera, fondo del color de fondo del tema
  sign-in.tsx        — formulario de acceso (email + contraseña + botón Google)
  sign-up.tsx        — formulario de registro en dos pasos (datos → verificación)
  onboarding.tsx     — elegir username y display_name tras cualquier tipo de registro
```

**`app/(auth)/sign-in.tsx`**

- Usa `useSignIn` de `@clerk/expo`.
- Campos: email, contraseña.
- Botón "Continuar con Google" que usa `useOAuth({ strategy: 'oauth_google' })`.
- Al completar, redirige a `/(tabs)/inicio`.
- Enlace a `/sign-up` para quien no tenga cuenta.

**`app/(auth)/sign-up.tsx`**

- Usa `useSignUp` de `@clerk/expo`.
- Dos pasos: (1) email + contraseña → Clerk envía código de verificación por email; (2) campo para introducir el código → `signUp.attemptEmailAddressVerification()`.
- El botón de Google inicia el mismo flujo OAuth que en `sign-in` (crea la cuenta si no existe, inicia sesión si ya existe).
- Tras verificar email o completar OAuth, redirige a `/(auth)/onboarding`.

**`app/(auth)/onboarding.tsx`**

- Siempre se muestra tras el registro para recoger `username` y `display_name`.
- Si el registro fue con Google, pre-rellena `display_name` con el nombre de la cuenta de Google.
- Al confirmar: llama a `POST /api/users` con el JWT de Clerk en el header `Authorization: Bearer <token>`. Si la respuesta es 200, redirige a `/(tabs)/inicio`.
- Si el `username` ya existe (respuesta 409), muestra el error en el campo correspondiente sin navegar.

Los formularios usan `Colors`, `Fonts`, `Spacing` de `@/theme` y los componentes reutilizables de `src/components/ui.tsx`. Si hay mockups de pantallas de autenticación en `references/Narrathia App Móvil.html`, se siguen esos diseños; si no, el estilo sigue el patrón visual del resto de la app.

### 5. Proteger las rutas de las pestañas

En `app/(tabs)/_layout.tsx`, añadir el guard antes del layout de tabs existente:

```tsx
import { useAuth } from "@clerk/expo";
import { Redirect } from "expo-router";

export default function TabsLayout() {
  const { isSignedIn, isLoaded } = useAuth();
  if (!isLoaded) return null;
  if (!isSignedIn) return <Redirect href="/(auth)/sign-in" />;
  // ... tabs existentes sin cambios
}
```

### 6. Añadir cierre de sesión en la pantalla de Perfil

En `app/(tabs)/perfil/index.tsx`, añadir un botón que llame a `useAuth().signOut()`. No hace falta una pantalla nueva: basta con un botón "Cerrar sesión" en la pantalla existente.

---

## Criterios de aceptación

- [ ] `npx tsc --noEmit` no da errores con los archivos nuevos.
- [ ] Un usuario puede registrarse con email + contraseña desde la app.
- [ ] Tras el registro, la pantalla de onboarding recoge `username` y `display_name`.
- [ ] Al completar el onboarding, existe una fila en la tabla `users` de Neon con el `clerk_id` correcto.
- [ ] Un usuario puede iniciar sesión con una cuenta ya registrada y llegar a las pestañas.
- [ ] Un usuario puede cerrar sesión y queda fuera de las pestañas (redirigido a `/(auth)/sign-in`).
- [ ] Google OAuth abre el flujo en un navegador interno y, tras autorizar, llega al onboarding (registro nuevo) o directamente a las pestañas (cuenta existente).
- [ ] Un usuario no autenticado que accede a cualquier pestaña es redirigido a `/(auth)/sign-in`.
- [ ] Si el `username` elegido en el onboarding ya existe, se muestra un error claro sin navegar.
- [ ] `npx expo export --platform android` y `--platform ios` compilan sin errores.

---

## Decisiones tomadas

| Decisión                                              | Alternativa descartada           | Motivo                                                                                      |
| ----------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------- |
| Apple Sign In fuera de esta spec                      | Incluirlo junto con Google       | Requiere macOS o cuenta Apple Developer para verificar; se difiere a una spec posterior     |
| Google OAuth mediante `useOAuth` de `@clerk/expo`     | `expo-auth-session` directamente | Clerk abstrae el redirect y el intercambio de tokens; menos código a mantener               |
| Onboarding siempre obligatorio para todos los métodos | Solo para email + contraseña     | `username` es NOT NULL en el schema; los usuarios de Google también deben elegirlo          |
| `display_name` pre-rellenado desde Google             | Formulario vacío para todos      | Mejora la experiencia sin añadir complejidad; el usuario puede cambiarlo antes de confirmar |
| Guard de auth en `(tabs)/_layout.tsx`                 | Guard en cada pestaña individual | Un solo punto de control es más seguro y evita omisiones si se añaden pestañas nuevas       |
| Cierre de sesión en la pantalla de Perfil existente   | Pantalla de ajustes separada     | No justifica una ruta nueva en esta spec; se puede mover a Ajustes en una spec posterior    |

---

## Riesgos

- **Google OAuth y el `scheme` de la app.** El redirect URI del flujo OAuth debe coincidir con el scheme declarado en `app.json`. Si Clerk devuelve un error de redirección, verificar que `app.json` tiene `"scheme"` definido y que ese valor está en la lista de **Allowed callback URLs** del panel de Clerk.
- **`expo-secure-store` no funciona en web.** El `tokenCache` de `ClerkProvider` (ya configurado en `app/_layout.tsx`) usa `expo-secure-store`, que no está disponible en el entorno web. No afecta a iOS ni Android; solo a `npx expo start --web`.
- **Código de verificación de email en desarrollo.** Con cuentas de Clerk de test, el email de verificación puede llegar con retraso. Usar **Clerk Dashboard → Logs** para ver el código si no llega al correo durante las pruebas.
- **Usuario de Google que ya tiene cuenta en Clerk.** Si un usuario intenta registrarse con Google y ya tiene una sesión existente, Clerk inicia sesión directamente. El flujo de onboarding en este caso redirigiría a las pestañas sin crear duplicados, ya que `POST /api/users` tiene `ON CONFLICT (clerk_id) DO NOTHING`.
