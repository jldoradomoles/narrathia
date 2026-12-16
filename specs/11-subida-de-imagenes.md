# SPEC 11 — Subida de imágenes del dispositivo (avatar propio)

**Estado:** aprobado  
**Fecha:** 2026-12-16  
**Depende de:** SPEC 10  
**Objetivo:** Una pieza común para elegir una imagen del dispositivo (galería o cámara), reducirla y subirla a Vercel Blob. La primera pantalla que la usa es «Editar perfil», para poner una foto propia como avatar.

---

## Alcance

### Dentro de esta spec

- Vercel Blob: store `narrathia-images` (público, región `cdg1`), conectado al proyecto. Crea `BLOB_READ_WRITE_TOKEN` en Production, Preview y Development.
- `POST /api/uploads` sube una imagen y devuelve su URL pública.
- `useImagePicker` (`src/lib/imagePicker.ts`) elige una imagen de la galería o de la cámara, la recorta y la reduce en el móvil.
- `useUploadImage` (`src/api/uploads.ts`) la sube.
- `ImagePickerButton` (`src/components/ImagePickerButton.tsx`) es el botón común que pregunta «Elegir de la galería» o «Hacer una foto».
- «Editar perfil»: opción «Usar una foto mía» junto a la galería de avatares.
- Al cambiar el avatar, la API borra del Blob la foto anterior del usuario, para no acumular imágenes.

### Fuera de esta spec

- Portadas de libros, imágenes del foro, de retos y de clubs. Quedan para la siguiente implementación y deben usar estas mismas piezas (`ImagePickerButton`, `useUploadImage`, `POST /api/uploads`) con su `kind`. Los mensajes del foro necesitan antes una columna de imagen en `posts` (migración).
- Moderación del contenido de las imágenes.

---

## Peso y formato

- La app siempre manda **JPEG**, recortado y reducido en el móvil:

  | `kind`       | Recorte | Ancho máximo | Calidad |
  | ------------ | ------- | ------------ | ------- |
  | `avatar`     | 1:1     | 512 px       | 0,7     |
  | `book-cover` | 2:3     | 800 px       | 0,7     |
  | `club`       | 1:1     | 512 px       | 0,7     |
  | `challenge`  | 4:3     | 800 px       | 0,7     |

- La API rechaza con 413 cualquier imagen de más de **300 KB**. Un avatar de 512 px suele ocupar entre 40 y 80 KB.
- Las imágenes van a Vercel Blob, no a la base de datos. En Neon solo se guarda la URL (`users.avatar_url`, `books.cover_url`, `clubs.cover_url`).

---

## API

### `POST /api/uploads`

Con sesión. Cuerpo JSON:

```json
{ "kind": "avatar", "data": "<JPEG en base64>" }
```

- `kind`: `avatar`, `book-cover`, `club` o `challenge`. Otro valor → 400.
- `data`: base64 de un JPEG (los bytes empiezan por `FF D8 FF`). Si no lo es → 400. Si pasa de 300 KB → 413.
- Límite de uso: `image-upload`, 20 al día por persona (429).
- Guarda en Blob como `<kind>/<aleatorio>.jpg`, con acceso público y `contentType: image/jpeg`.
- Responde `200 { "url": "https://….public.blob.vercel-storage.com/avatar/….jpg" }`.

Se manda en base64 dentro de JSON porque el `fetch` de React Native no envía bien cuerpos binarios desde un archivo local, y el router ya lee JSON. Con 300 KB el cuerpo queda muy por debajo del límite de 4,5 MB de Vercel.

### `PATCH /api/users/me`

Sin cambios en lo que acepta. Si cambia `avatarUrl` y el anterior era una foto `avatar/` del Blob, la API la borra después de guardar. Si el borrado falla, no se avisa a la app.

---

## App

- `useImagePicker({ aspect, maxWidth })` devuelve `pick(source: 'library' | 'camera')`:
  - Pide el permiso que haga falta. Si se deniega, devuelve `{ status: 'denied' }`.
  - Abre el selector con `allowsEditing` y el `aspect` pedido.
  - Reduce la imagen con `expo-image-manipulator` y la guarda como JPEG con base64.
  - Devuelve `{ status: 'picked', image: { uri, base64 } }`, o `{ status: 'canceled' }`.
- `ImagePickerButton` muestra un diálogo con «Elegir de la galería», «Hacer una foto» y «Cancelar». Si el permiso se deniega, explica el motivo y ofrece «Abrir ajustes» (`Linking.openSettings`).
- «Editar perfil»:
  - Debajo de la rejilla de avatares, el botón «Usar una foto mía».
  - La foto elegida aparece como una opción más de la rejilla, la primera y marcada. Si el usuario ya tenía una foto propia, aparece marcada al abrir la pantalla.
  - Al pulsar «Guardar», se sube la foto (`POST /api/uploads`) y su URL se manda en el mismo `PATCH /api/users/me`. Si la subida falla, sale «No se pudo subir la foto» y no se guarda nada.
  - Si el usuario elige otra foto o un avatar de la galería antes de guardar, no se sube nada.
- `app.json`: plugin `expo-image-picker` con textos de permiso en español y sin micrófono.

---

## Criterios de aceptación

- [ ] `POST /api/uploads` sin sesión → 401; con `kind` desconocido o datos que no son JPEG → 400; con más de 300 KB → 413; pasado el límite diario → 429.
- [ ] `POST /api/uploads` válido guarda en Blob con `<kind>/…jpg` y devuelve la URL.
- [ ] `PATCH /api/users/me` con otro avatar borra la foto anterior del Blob; no borra los avatares `preset:` ni las URL ajenas al Blob.
- [ ] En «Editar perfil», elegir una foto la muestra marcada en la rejilla y activa «Guardar».
- [ ] Guardar sube la foto y envía su URL en `avatarUrl`.
- [ ] Si la subida falla, se muestra el error y no se envía el `PATCH`.
- [ ] Un usuario con foto propia la ve marcada al abrir la pantalla.
- [ ] Cancelar el selector no cambia nada.
