# SPEC 02 — Autenticación con Clerk

**Estado:** implementado  
**Fecha:** 2026-12-02  
**Depende de:** SPEC 01  
**Objetivo:** Integrar Clerk en Narrathia como proveedor de autenticación completo: SDK móvil, pantallas de login y registro con formularios propios, onboarding post-registro, protección de rutas y sincronización de usuarios con Neon.

---

## Alcance

### Dentro de esta spec

- Instalar `@clerk/expo` y configurar `ClerkProvider` en `app/_layout.tsx`.
- Variables de entorno: `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`.
- Grupo de rutas `app/(auth)/` con tres pantallas de formularios propios: `sign-in`, `sign-up`, `onboarding`.
- Métodos de autenticación: email + contraseña, Google OAuth, Apple Sign In.
- Protección de rutas: todas las pestañas redirigen a `/sign-in` si no hay sesión activa.
- API route `POST /api/users` — crea la fila en la tabla `users` de Neon al completar el onboarding.
- API route `POST /api/webhooks/clerk` — escucha `user.updated` y `user.deleted` y sincroniza con Neon.
- Verificación del JWT de Clerk en las API routes de Vercel.

### Fuera de esta spec

- Edición de perfil (pantalla de Perfil — spec separada).
- Recuperación de contraseña (delegada al flujo nativo de Clerk).
- Row Level Security en Neon.
- Social profile linking (vincular cuentas).
- Notificaciones push asociadas a sesiones.

---

## Modelo de datos

No se introducen tablas nuevas. La tabla `users` ya contiene `clerk_id TEXT NOT NULL UNIQUE` en `db/schema.sql`. No se modifica el schema.

La fila en `users` se crea durante el onboarding mediante `POST /api/users`, no por webhook. El webhook solo gestiona actualizaciones y eliminaciones.

---

## Plan de implementación

### 1. Crear la aplicación en el panel de Clerk

- Acceder a [clerk.com](https://clerk.com) y crear una aplicación llamada `narrathia`.
- Activar los métodos de autenticación: email + contraseña, Google OAuth, Apple Sign In.
- En la sección **Webhooks**, crear un endpoint apuntando a `https://<dominio-vercel>/api/webhooks/clerk` y suscribirse a los eventos `user.updated` y `user.deleted`.
- Copiar las claves: `Publishable Key` y `Secret Key`. Copiar el `Signing Secret` del webhook.

### 2. Configurar variables de entorno

En `.env.local` (local, ya ignorado por `.gitignore`):

```
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
CLERK_WEBHOOK_SECRET=whsec_...
```

En Vercel, añadir las tres variables para los entornos Development/Preview y Production (con las claves correspondientes a cada entorno de Clerk).

### 3. Instalar dependencias

```bash
npx expo install @clerk/expo expo-secure-store expo-web-browser expo-auth-session
npm install --save-dev svix
```

> `expo-secure-store` es el almacén de tokens que `@clerk/expo` requiere. `svix` verifica las firmas de los webhooks. `expo-web-browser` y `expo-auth-session` son necesarios para OAuth.

### 4. Configurar ClerkProvider

En `app/_layout.tsx`, envolver el árbol existente con `ClerkProvider`:

```tsx
import { ClerkProvider, ClerkLoaded } from "@clerk/expo";
import * as SecureStore from "expo-secure-store";

const tokenCache = {
  async getToken(key: string) {
    return SecureStore.getItemAsync(key);
  },
  async saveToken(key: string, value: string) {
    return SecureStore.setItemAsync(key, value);
  },
  async clearToken(key: string) {
    return SecureStore.deleteItemAsync(key);
  },
};

export default function RootLayout() {
  // ... carga de fuentes existente
  return (
    <ClerkProvider
      publishableKey={process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!}
      tokenCache={tokenCache}
    >
      <ClerkLoaded>{/* Stack existente */}</ClerkLoaded>
    </ClerkProvider>
  );
}
```

### 5. Crear el grupo de rutas de autenticación

Estructura de archivos nuevos:

```
app/(auth)/
  _layout.tsx        — stack sin cabecera, fondo del tema Narrathia
  sign-in.tsx        — formulario de acceso
  sign-up.tsx        — formulario de registro
  onboarding.tsx     — elegir username y display_name (solo post-registro)
```

**`app/(auth)/sign-in.tsx`** — usa `useSignIn` de `@clerk/expo`. Campos: email, contraseña. Botones de OAuth para Google y Apple. Al completar, redirige a `/(tabs)/inicio`.

**`app/(auth)/sign-up.tsx`** — usa `useSignUp` de `@clerk/expo`. Flujo en dos pasos: (1) email + contraseña → Clerk envía código de verificación; (2) verificar código → redirigir a `/onboarding`.

**`app/(auth)/onboarding.tsx`** — campos: `username` y `display_name`. Al confirmar, llama a `POST /api/users` con el JWT de Clerk. Si la respuesta es 200, redirige a `/(tabs)/inicio`.

Los formularios usan `Colors`, `Fonts`, `Spacing` de `@/theme` y los componentes de `src/components/ui.tsx`.

### 6. Proteger las rutas de las pestañas

En `app/(tabs)/_layout.tsx`, añadir un guard con `useAuth`:

```tsx
import { useAuth } from "@clerk/expo";
import { Redirect } from "expo-router";

export default function TabsLayout() {
  const { isSignedIn, isLoaded } = useAuth();
  if (!isLoaded) return null;
  if (!isSignedIn) return <Redirect href="/(auth)/sign-in" />;
  // ... tabs existentes
}
```

### 7. Crear la API route `POST /api/users`

Archivo: `api/users.ts`

- Verifica el JWT de Clerk con el SDK de Node (`@clerk/backend`).
- Extrae el `clerk_id` del token.
- Inserta en `users` (Neon, vía `src/db/client.ts`): `clerk_id`, `username`, `display_name`, `avatar_url` (opcional).
- Devuelve 200 con la fila creada, o 409 si `username` ya existe.

```bash
npm install --save-dev @clerk/backend
```

### 8. Crear la API route `POST /api/webhooks/clerk`

Archivo: `api/webhooks/clerk.ts`

- Verifica la firma del webhook con `svix` usando `CLERK_WEBHOOK_SECRET`.
- Para `user.updated`: actualiza `avatar_url` y `updated_at` en `users` donde `clerk_id` coincide.
- Para `user.deleted`: elimina la fila de `users` donde `clerk_id` coincide.
- Devuelve 200 en todos los casos válidos.

### 9. Verificar en Vercel

- Desplegar y confirmar que el endpoint `/api/webhooks/clerk` responde 200 ante el test del panel de Clerk.
- Comprobar que las tres variables de entorno están activas en Vercel.

---

## Criterios de aceptación

- [ ] `@clerk/expo` está en `package.json` y `npx tsc --noEmit` no da errores.
- [ ] `ClerkProvider` envuelve el árbol en `app/_layout.tsx`.
- [ ] Un usuario puede registrarse con email + contraseña desde la app.
- [ ] Tras el registro, la pantalla de onboarding recoge `username` y `display_name`.
- [ ] Al completar el onboarding, existe una fila en la tabla `users` de Neon con el `clerk_id` correcto.
- [ ] Un usuario puede iniciar sesión con una cuenta ya registrada y llegar a las pestañas.
- [ ] Un usuario puede cerrar sesión y queda fuera de las pestañas.
- [ ] Google OAuth abre el flujo OAuth en un browser interno y completa el login.
- [ ] Apple Sign In funciona en un dispositivo/simulador iOS. _(pendiente: requiere Mac con Xcode o cuenta de Apple Developer; el código se implementa pero la verificación queda diferida)_
- [ ] Un usuario no autenticado que accede a cualquier pestaña es redirigido a `/sign-in`.
- [ ] El endpoint `/api/webhooks/clerk` responde 200 ante el test del panel de Clerk.
- [ ] `user.deleted` en Clerk elimina la fila correspondiente en Neon.
- [ ] `npx expo export --platform android` y `--platform ios` compilan sin errores.

---

## Decisiones tomadas

| Decisión                                                          | Alternativa descartada               | Motivo                                                                                                         |
| ----------------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Formularios propios con hooks de Clerk                            | Componentes preconstruidos de Clerk  | El diseño de Narrathia (paleta rosa/burdeos, Playfair Display + Inter) no casa con los componentes por defecto |
| La fila en `users` se crea en el onboarding vía `POST /api/users` | Crearla en el webhook `user.created` | `username` y `display_name` son NOT NULL en el schema; Clerk no los tiene en el momento del registro           |
| Webhook solo para `user.updated` y `user.deleted`                 | Webhook para los tres eventos        | La creación necesita datos extra que solo el usuario puede aportar en el onboarding                            |
| UUID propio + columna `clerk_id`                                  | Clerk ID como clave primaria         | El schema ya tiene esta estructura; desacopla el schema de Clerk si en el futuro se cambia de proveedor        |
| Email + contraseña + Google + Apple en esta spec                  | Solo email + contraseña en MVP       | El usuario decidió incluir los tres métodos desde el inicio                                                    |
| Onboarding incluido en esta spec                                  | Spec separada de perfil              | El onboarding es parte del flujo de registro y es necesario para crear la fila en Neon                         |

---

## Riesgos

- **Apple Sign In** requiere macOS + Xcode (el simulador de iOS no existe en Windows) o una cuenta activa de Apple Developer para instalar en dispositivo real. Se implementa el código ahora (es obligatorio para la App Store si hay Google OAuth), pero no se puede verificar hasta tener acceso a un Mac o cuenta de desarrollador. En Android no está disponible.
- **Google OAuth en Expo** requiere configurar el `scheme` de la app y un `redirectUri` válido en la Google Cloud Console. Si hay errores de redirección, revisar `expo-auth-session` y el `scheme` declarado en `app.json`.
- **El endpoint de webhook no existe todavía** al crear la aplicación de Clerk. Registrar el endpoint en el panel de Clerk solo después de haber desplegado en Vercel.
- **`expo-secure-store` no funciona en web.** Si se prueba con `npx expo start --web`, el token cache fallará. Solo afecta al entorno web; en iOS y Android funciona correctamente.
