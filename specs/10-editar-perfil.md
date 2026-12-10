# SPEC 10 — Pantalla de edición del perfil y cierre de sesión

**Estado:** aprobado  
**Fecha:** 2026-12-10  
**Depende de:** SPEC 04, SPEC 05  
**Objetivo:** Crear la pantalla `perfil/editar`, donde el usuario cambia su avatar (de una galería), nombre, nombre de usuario, frase y gustos literarios, y cierra la sesión.

---

## Alcance

### Dentro de esta spec

- Ruta nueva `app/(tabs)/perfil/editar.tsx`, apilada dentro de la pestaña Perfil.
- La abren la pastilla «Editar perfil» y el lápiz del avatar de `app/(tabs)/perfil/index.tsx`.
- Campos editables:
  - **Avatar:** se elige entre 16 avatares de la galería, que salen de `references/avatar/`.
  - **Nombre** (`display_name`).
  - **Nombre de usuario** (`username`).
  - **Frase** (`bio`).
  - **Gustos literarios** (`user_favorite_genres`): pueden ser 0, o entre 4 y 8.
- Un único botón «Guardar» envía todos los cambios en un solo `PATCH /api/users/me`.
- Si el usuario sale con cambios sin guardar, se le pide confirmación.
- Botón «Cerrar sesión» al final de la pantalla, con un diálogo de confirmación.
- `GET /api/users/me` devuelve `favoriteGenres`.
- `PATCH /api/users/me` acepta `username` y `genreSlugs`.
- Regla de formato del nombre de usuario, aplicada en la edición, en el onboarding y en la API.
- El panel «Mis gustos literarios» del Perfil muestra los gustos reales y se adapta a cuántos haya.

### Fuera de esta spec

- Subir una foto propia como avatar (`expo-image-picker`, Vercel Blob y endpoint de subida). Irá en la SPEC 11.
- Cambiar el email o la contraseña. Los gestiona Clerk y necesitan verificación por código.
- Pedir los gustos durante el onboarding.
- Borrar la cuenta.
- Ajustes de la app (notificaciones, tema…).

---

## Modelo de datos

No se crean tablas ni se modifica el schema. Esta spec usa `users` (`username`, `display_name`, `bio`, `avatar_url`), `genres` y `user_favorite_genres`.

**`avatar_url`** admite tres tipos de valor:

| Valor                    | Significado                                                            |
| ------------------------ | ---------------------------------------------------------------------- |
| `null`                   | Sin avatar elegido. La app muestra el avatar por defecto (`avatar-3`). |
| `preset:<clave>`         | Avatar de la galería. Ejemplo: `preset:avatar-7`, `preset:avatar-dog`. |
| `http://…` o `https://…` | Imagen remota. La seed puede traer alguna, y la SPEC 11 la usará.      |

Si llega un valor `preset:` con una clave desconocida, la app muestra el avatar por defecto.

**Contrato de `/api/users/me`:**

```ts
// GET /api/users/me y respuesta de PATCH /api/users/me (mismo cuerpo)
type Me = {
  id: string;
  clerkId: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  role: "user" | "admin";
  level: {
    id: number;
    slug: string;
    name: string;
    minBooks: number;
    nextMinBooks: number | null;
  } | null;
  stats: { booksRead: number; toRead: number };
  favoriteGenres: { slug: string; name: string }[]; // nuevo; ordenado por name
  createdAt: string;
};

// Cuerpo de PATCH /api/users/me: todos los campos son opcionales, pero hace falta al menos uno
type UpdateMe = {
  username?: string; // nuevo
  displayName?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  genreSlugs?: string[]; // nuevo; reemplaza todos los gustos
};
```

**Reglas de validación** (se aplican igual en la app y en la API):

- `username`: `^[a-z0-9_]{3,20}$`. Si no cumple, 400. Si ya lo usa otro usuario, 409. En el campo de la app, lo que se escribe se pasa a minúsculas.
- `displayName`: entre 1 y 40 caracteres, sin contar los espacios de los extremos. Si no cumple, 400.
- `bio`: como mucho 160 caracteres. Una cadena vacía se guarda como `null`.
- `avatarUrl`: `null`, una clave `preset:` que exista o una URL `https://`. Cualquier otro valor da 400.
- `genreSlugs`: tiene 0 elementos o entre 4 y 8, sin repetidos, y cada slug existe en `genres`. Si no, 400.

**Ilustraciones de los gustos.** Ocho géneros tienen ilustración propia en `assets/images/tastes/`. El resto usa el icono `book` de `Icon` sobre un fondo neutro.

| slug               | Ilustración    |
| ------------------ | -------------- |
| `novela-historica` | `history.png`  |
| `fantasia`         | `fantasy.png`  |
| `misterio`         | `mystery.png`  |
| `romantica`        | `romance.png`  |
| `ciencia-ficcion`  | `scifi.png`    |
| `viajes`           | `travel.png`   |
| `naturaleza`       | `nature.png`   |
| `clasicos`         | `classics.png` |

---

## Plan de implementación

Cada paso empieza con su prueba, que debe fallar antes de escribir el código.

### 1. Validación compartida del nombre de usuario

- Crear `api/_username.ts` y `src/lib/username.ts`, cada uno con la constante `USERNAME_RE` y la función `isValidUsername`.
- Una prueba comprueba que las dos expresiones regulares son idénticas. Se duplica porque las funciones de `api/` y la app no comparten código.
- `POST /api/users` (`handleUsers` en `api/router.ts`) devuelve 400 si el `username` no cumple la regla.

### 2. `GET /api/users/me` devuelve los gustos

- En `handleUsersMe`, añadir `favoriteGenres`: los `{ slug, name }` de `user_favorite_genres` unidos con `genres` y ordenados por `name`. Si no tiene ninguno, devuelve `[]`.
- Sacar la lectura a una función `loadMe(sql, clerkId)` para que el PATCH devuelva el mismo cuerpo.

### 3. `PATCH /api/users/me` acepta `username` y `genreSlugs`

- Validar todos los campos con las reglas del modelo de datos antes de escribir nada.
- Aplicar en una sola transacción (`sql.transaction`) el `UPDATE users` y el reemplazo de los gustos: `DELETE` de los del usuario más `INSERT` de los nuevos.
- Si `username` ya existe (código `23505`), devolver 409 `{ error: 'Username already taken' }`.
- Si todo va bien, responder 200 con el cuerpo de `loadMe`.

### 4. Avatares de la galería

- Copiar los 16 PNG de `references/avatar/` a `assets/images/avatars/`.
- Crear `src/lib/avatars.ts` con:
  - `PRESET_AVATARS`: la lista ordenada de `{ key, source }`.
  - `DEFAULT_AVATAR_KEY = 'avatar-3'`.
  - `avatarSource(avatarUrl)`: devuelve el `require` local, `{ uri }` o el avatar por defecto, según el tipo de valor.
- En `app/(tabs)/perfil/index.tsx`, usar `avatarSource` en lugar de la lógica actual.

### 5. Cliente de la API

- En `src/api/client.ts`, añadir `apiPatch<T>(path, body, token)`. Usa la misma base y el mismo token que `useApiGet`, y lanza un `ApiError` con el `status` HTTP.
- En `src/api/me.ts`:
  - Añadir `favoriteGenres` al tipo `Me`.
  - Añadir el hook `useUpdateMe()`, que devuelve `{ save(body), saving }` y llama a `apiPatch('/api/users/me', …)`.
- Crear `src/api/genres.ts` con `useGenres()`, que llama a `GET /api/genres`.

### 6. Ilustraciones de los gustos

- Crear `src/lib/genreArt.ts` con el mapa `slug → { icon, bg }` de la tabla anterior y `genreArt(slug)`, que devuelve el fallback para los demás.
- `TASTES` desaparece de `src/components/art/ProfileArt.tsx`. `TasteIcon` se queda, pero pinta el icono `book` cuando no hay ilustración.

### 7. Panel «Mis gustos literarios» con datos reales

- El panel pinta `me.data.favoriteGenres` con `genreArt` y adapta la rejilla a entre 4 y 8 elementos.
- Si no hay gustos, muestra el texto «Elige tus gustos» como botón, que navega a `/perfil/editar`.
- La pantalla de Perfil recarga `useMe` cada vez que recupera el foco (`useFocusEffect`), para que se vea lo guardado al volver de la edición.

### 8. Pantalla `app/(tabs)/perfil/editar.tsx`: formulario

- Cabecera con `BackButton` y el título «Editar perfil».
- Mientras `useMe` carga, se ve un indicador. Si falla, aparece «No se pudo cargar tu perfil» con «Reintentar», igual que en el Perfil.
- Secciones, en este orden:
  1. **Avatar:** rejilla con los 16 de `PRESET_AVATARS`. El elegido lleva un anillo `Colors.primary`, y cada avatar tiene la etiqueta de accesibilidad «Avatar N».
  2. **Nombre:** `TextInput`.
  3. **Nombre de usuario:** `TextInput` con el prefijo `@`. El error aparece debajo del campo, con los textos «Usa entre 3 y 20 letras minúsculas, números o \_» y «Ese nombre de usuario ya está cogido».
  4. **Frase:** `TextInput` multilínea con el contador `n / 160`.
  5. **Gustos literarios:** un `Chip` por cada género de `useGenres()` que se puede marcar, con el contador `n / 8`. Debajo, la pista «Elige entre 4 y 8, o ninguno». Cuando ya hay 8, el resto de chips se desactiva.
- «Guardar» está desactivado si no hay cambios, si algún campo no es válido o mientras se guarda.
- Al pulsar «Guardar» se envían solo los campos cambiados. Si sale bien, se vuelve al Perfil. Si sale mal (y no es 409), aparece «No se pudieron guardar los cambios» encima del botón, y el formulario conserva lo escrito.
- Medidas, colores y tipografías salen de los tokens de `@/theme`, y las piezas, de `ui.tsx`. No hay maqueta de esta pantalla en `references/`, así que se sigue el estilo de las cards del Perfil.

### 9. Pantalla de edición: cambios sin guardar y cierre de sesión

- Si hay cambios sin guardar y el usuario sale (botón atrás o gesto), aparece un `Alert` «¿Descartar los cambios?» con «Seguir editando» y «Descartar». Antes de elegir la API, consultar la documentación de expo-router para SDK 58 (`usePreventRemove` o equivalente).
- Al final de la pantalla, el botón secundario «Cerrar sesión» abre un `Alert` «¿Cerrar sesión?» con «Cancelar» y «Cerrar sesión».
- Si confirma, se llama a `useAuth().signOut()` y luego `router.replace('/(auth)/sign-in')`.

### 10. Conectar el Perfil y el onboarding

- La pastilla «Editar perfil» y el lápiz del avatar del Perfil navegan a `/perfil/editar`.
- `app/(auth)/onboarding.tsx` pasa a minúsculas lo que se escribe en el nombre de usuario y valida el campo con `isValidUsername`. Si no cumple, muestra debajo del campo el mismo mensaje que la edición y no llama a la API.

---

## Criterios de aceptación

- [ ] `npm test` pasa, y hay pruebas nuevas para la API, la pantalla de edición, el panel de gustos y el onboarding.
- [ ] `npx tsc --noEmit` no da errores.
- [ ] `npx expo export --platform android` y `--platform ios` compilan sin errores.
- [ ] `GET /api/users/me` devuelve `favoriteGenres`, que vale `[]` para un usuario sin gustos.
- [ ] `PATCH /api/users/me` con un `username` libre y válido lo cambia y responde 200 con el cuerpo completo de `Me`.
- [ ] `PATCH /api/users/me` con un `username` que ya usa otro usuario responde 409.
- [ ] `PATCH /api/users/me` con `username: "Ab"` responde 400.
- [ ] `PATCH /api/users/me` con 3 o con 9 `genreSlugs` responde 400, y los gustos guardados no cambian.
- [ ] `PATCH /api/users/me` con `genreSlugs: []` borra todos los gustos.
- [ ] `PATCH /api/users/me` con un slug inexistente responde 400.
- [ ] `PATCH /api/users/me` con `avatarUrl: "preset:avatar-99"` responde 400.
- [ ] `POST /api/users` con un `username` que no cumple la regla responde 400.
- [ ] Pulsar «Editar perfil» o el lápiz del avatar en el Perfil abre la pantalla «Editar perfil».
- [ ] La pantalla de edición muestra rellenos el avatar, el nombre, el usuario, la frase y los gustos actuales.
- [ ] «Guardar» está desactivado si no hay cambios.
- [ ] «Guardar» está desactivado si hay entre 1 y 3 gustos marcados.
- [ ] Con 8 gustos marcados no se puede marcar un noveno.
- [ ] Elegir otro avatar y guardar envía `avatarUrl: "preset:<clave>"`, vuelve al Perfil, y el Perfil muestra el nuevo avatar.
- [ ] Guardar un nombre de usuario cogido muestra «Ese nombre de usuario ya está cogido» bajo el campo, y la pantalla no se cierra.
- [ ] Salir con cambios sin guardar muestra «¿Descartar los cambios?». «Seguir editando» se queda en la pantalla, y «Descartar» vuelve al Perfil.
- [ ] «Cerrar sesión» pide confirmación. «Cancelar» no hace nada, y confirmar llama a `signOut` y lleva a `/(auth)/sign-in`.
- [ ] El panel «Mis gustos literarios» muestra los gustos guardados, con su ilustración o con el icono genérico.
- [ ] Con 0 gustos, el panel muestra «Elige tus gustos», que abre la edición.
- [ ] Un `avatarUrl` `null` o con una clave desconocida se ve como el avatar por defecto (`avatar-3`).
- [ ] El onboarding rechaza `Mi Usuario` sin llamar a la API y muestra el mensaje de formato.

---

## Decisiones tomadas

| Decisión                                                                       | Alternativa descartada                        | Motivo                                                                                                 |
| ------------------------------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Subir una foto propia va en la SPEC 11                                         | Incluirla aquí                                | Añade almacenamiento, un endpoint de subida y un permiso nativo: es un área nueva del sistema          |
| Avatar de la galería guardado como `preset:<clave>`                            | URL pública servida desde Vercel              | No depende de la red ni del despliegue. Las URL `https://` quedan libres para la SPEC 11               |
| Gustos dentro de `/api/users/me` (`genreSlugs`)                                | Endpoint aparte `/api/users/me/genres`        | Un «Guardar», una llamada y una transacción. No pueden quedar los datos a medias                       |
| 0 gustos, o entre 4 y 8                                                        | Siempre entre 4 y 8                           | Los usuarios actuales no tienen gustos. No se les obliga a elegirlos para cambiar solo la frase        |
| Se pueden elegir todos los géneros de `genres`                                 | Solo los 8 con ilustración                    | No se pierden géneros. Los que no tienen ilustración usan un icono genérico                            |
| Regla `^[a-z0-9_]{3,20}$` también en el onboarding y en la API                 | Solo en la edición                            | La regla es la misma, se cree la cuenta o se edite. La API la aplica aunque la app falle               |
| Expresión regular duplicada en `api/` y `src/`, con una prueba que las compara | Importar desde `src/` en la función de Vercel | Las funciones de `api/` y la app no comparten código. La prueba evita que las dos copias se separen    |
| Un solo botón «Guardar»                                                        | Guardar cada campo al salir de él             | Menos llamadas y un único estado de error                                                              |
| Confirmar antes de descartar los cambios y de cerrar la sesión                 | Actuar directamente                           | Son acciones que no se deshacen                                                                        |
| Cerrar sesión desde la pantalla de edición                                     | Botón en el Perfil, como pedía la SPEC 04     | Agrupa la gestión de la cuenta en una sola pantalla. Sustituye el paso 6 de la SPEC 04, que no se hizo |
| El Perfil recarga al recuperar el foco                                         | Store global compartida (Zustand)             | Las stores aún no se usan en las pantallas. Recargar es lo más sencillo                                |
| `displayName` de 1 a 40 caracteres y `bio` de hasta 160                        | Sin límites                                   | Así el nombre y la frase caben en la cabecera del Perfil sin desbordarla                               |

---

## Riesgos

| Riesgo                                                                                                            | Mitigación                                                                                             |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Hay usuarios en la seed cuyo `username` no cumple la nueva regla                                                  | El PATCH solo valida `username` si llega en el cuerpo, y la app solo lo envía si ha cambiado           |
| La API para bloquear la salida con cambios pendientes cambia entre versiones de expo-router                       | Consultar la documentación de SDK 58 antes de implementar el paso 9                                    |
| `sql.transaction` de `@neondatabase/serverless` no está disponible en la versión instalada                        | Comprobarlo en su documentación. Si no lo está, usar una sola sentencia con CTE para el reemplazo      |
| Las 16 imágenes de avatar aumentan el tamaño del paquete                                                          | Comprobar su peso al copiarlas. Si alguna pesa más de 200 KB, convertirla a `.webp`                    |
| Preview despliega la API y la app apunta a ella: si la app sale antes que la API, el PATCH con `genreSlugs` falla | Desplegar primero la API (pasos 1–3) en la rama de Preview y comprobarla antes de conectar la pantalla |

---

## Lo que **no** entra en esta spec

- Subir una foto propia como avatar (SPEC 11).
- Cambiar el email o la contraseña.
- Pedir los gustos en el onboarding.
- Borrar la cuenta.
- Ajustes de la app.

Si alguna de estas cosas se hace, irá en su propia spec.
