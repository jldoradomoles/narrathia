# SPEC 06 — API endpoints: Fase 2 (reseñas y diario)

**Estado:** implementado  
**Fecha:** 2026-12-08  
**Depende de:** SPEC 05  
**Objetivo:** Crear los endpoints REST de Vercel para reseñas de libros y entradas del diario lector.

---

## Alcance

### Dentro de esta spec

- `GET /api/reviews` — reseñas de un libro (público).
- `POST /api/reviews` — crear reseña (auth; exige que el libro esté en `user_books`).
- `PATCH /api/reviews/[id]` — editar reseña propia.
- `DELETE /api/reviews/[id]` — borrar reseña propia.
- `GET /api/diary` — entradas del diario del usuario autenticado (privado, filtrable por libro).
- `POST /api/diary` — crear entrada del diario.
- `PATCH /api/diary/[id]` — editar entrada propia.
- `DELETE /api/diary/[id]` — borrar entrada propia.
- Lista de emociones válidas para el campo `emotions` de las entradas del diario.

### Fuera de esta spec

- **Fase 3:** clubs, posts, comentarios, seguidores, retos, monedas.
- Reseñas públicas con paginación avanzada (cursor-based).
- Moderar o reportar reseñas.
- Hacer entradas del diario públicas (requiere campo extra en la tabla; spec posterior).
- Estadísticas de lectura agregadas por usuario.

---

## Modelo de datos

No se crean tablas nuevas. Esta spec usa `reviews` y `diary_entries` del schema existente.

**Lista de emociones válidas** (definida en la API, no en la DB):

```ts
const VALID_EMOTIONS = [
  "feliz",
  "triste",
  "emocionada",
  "motivada",
  "nostálgica",
  "aburrida",
  "sorprendida",
  "reflexiva",
  "frustrada",
  "inspirada",
  "asustada",
  "ansiosa",
] as const;
```

Esta lista se exporta desde `api/_emotions.ts` para reutilizarla en los handlers.

---

## Decisiones de diseño

| Decisión                                  | Alternativa                  | Motivo                                                                                  |
| ----------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------- |
| GET de reseñas es público                 | Requiere auth                | Permite mostrar valoraciones en la ficha del libro sin obligar al login                 |
| POST de reseña exige fila en `user_books` | Permitir sin restricción     | Coherencia: solo se puede reseñar lo que se ha añadido a la biblioteca                  |
| Emociones con lista fija en la API        | Texto libre                  | Facilita filtros futuros y evita ruido en la DB; la tabla puede ampliarse sin migración |
| Diario siempre privado                    | Entradas públicas opcionales | Simplicidad; la visibilidad pública se añade en una spec posterior si hay demanda       |
| Patrón `index.ts` + `[id].ts` por recurso | Un archivo por método        | Mismo patrón que SPEC 05; mantiene coherencia en la estructura de `api/`                |

---

## Plan de implementación

### 1. Constantes de emociones (`api/_emotions.ts`)

Crear `api/_emotions.ts` con la constante `VALID_EMOTIONS` (array de strings de solo lectura) exportada para ser usada en los handlers del diario.

### 2. `GET /api/reviews` y `POST /api/reviews`

Archivo: `api/reviews/index.ts`

**GET** — no requiere autenticación. Parámetro obligatorio: `bookId` (UUID). Devuelve las reseñas del libro ordenadas por `created_at DESC`, con `limit`/`offset` (máx. 50, por defecto 20):

```json
{
  "items": [
    {
      "id": "uuid",
      "rating": 4,
      "body": "string | null",
      "startDate": "date | null",
      "endDate": "date | null",
      "createdAt": "ISO date",
      "user": {
        "id": "uuid",
        "username": "string",
        "displayName": "string",
        "avatarUrl": "string | null"
      }
    }
  ],
  "total": 10,
  "limit": 20,
  "offset": 0
}
```

Si falta `bookId`, responde 400.

**POST** — requiere autenticación. Body: `{ bookId, rating, body?, startDate?, endDate? }`.

Validaciones:

- `rating` debe ser entero entre 1 y 5; si no, responde 400.
- Debe existir una fila en `user_books` para `(user_id, bookId)`; si no, responde 422 con `"Book not in user library"`.
- Si ya existe una reseña del usuario para ese libro (UNIQUE constraint), responde 409.

Responde 201 con la reseña creada. El trigger `trg_sync_book_rating` actualiza `avg_rating` en `books` automáticamente.

### 3. `PATCH /api/reviews/[id]` y `DELETE /api/reviews/[id]`

Archivo: `api/reviews/[id].ts`

Ambos métodos requieren autenticación. Solo el autor puede editar o borrar su reseña (403 si es de otro usuario, 404 si no existe).

**PATCH** — acepta cualquier subconjunto de `{ rating, body, startDate, endDate }`. Misma validación de `rating` que en POST. Responde con la reseña actualizada.

**DELETE** — responde 204 sin cuerpo.

### 4. `GET /api/diary` y `POST /api/diary`

Archivo: `api/diary/index.ts`

Siempre requiere autenticación.

**GET** — devuelve las entradas del diario del usuario autenticado, ordenadas por `entry_date DESC`. Acepta:

- `bookId` (UUID, opcional): filtra por libro.
- `limit` / `offset` (máx. 50, por defecto 20).

Responde con:

```json
{
  "items": [
    {
      "id": "uuid",
      "bookId": "uuid",
      "entryDate": "date",
      "notes": "string | null",
      "quote": "string | null",
      "emotions": ["feliz", "motivada"],
      "createdAt": "ISO date"
    }
  ],
  "total": 5,
  "limit": 20,
  "offset": 0
}
```

**POST** — body: `{ bookId, entryDate?, notes?, quote?, emotions? }`.

- `entryDate` por defecto es la fecha actual.
- Si `emotions` contiene valores fuera de `VALID_EMOTIONS`, responde 400 con la lista de valores inválidos.
- Responde 201 con la entrada creada.

### 5. `PATCH /api/diary/[id]` y `DELETE /api/diary/[id]`

Archivo: `api/diary/[id].ts`

Siempre requiere autenticación. Solo el dueño puede editar o borrar (403 si es de otro, 404 si no existe).

**PATCH** — acepta cualquier subconjunto de `{ entryDate, notes, quote, emotions }`. Misma validación de `emotions`. Responde con la entrada actualizada.

**DELETE** — responde 204 sin cuerpo.

---

## Criterios de aceptación

- [ ] `npx tsc --noEmit` no da errores con los archivos nuevos.
- [ ] `GET /api/reviews?bookId=<uuid>` sin token devuelve las reseñas del libro.
- [ ] `GET /api/reviews` sin `bookId` devuelve 400.
- [ ] `POST /api/reviews` con libro no añadido a la biblioteca devuelve 422.
- [ ] `POST /api/reviews` con `rating` fuera de 1–5 devuelve 400.
- [ ] `POST /api/reviews` con datos válidos devuelve 201 y actualiza `avg_rating` en `books`.
- [ ] `POST /api/reviews` duplicada (mismo usuario y libro) devuelve 409.
- [ ] `PATCH /api/reviews/:id` con token de otro usuario devuelve 403.
- [ ] `DELETE /api/reviews/:id` elimina la reseña y devuelve 204.
- [ ] `GET /api/diary` sin token devuelve 401.
- [ ] `GET /api/diary?bookId=<uuid>` devuelve solo entradas de ese libro.
- [ ] `POST /api/diary` con una emoción inválida devuelve 400.
- [ ] `POST /api/diary` con datos válidos devuelve 201.
- [ ] `PATCH /api/diary/:id` con token de otro usuario devuelve 403.
- [ ] `DELETE /api/diary/:id` elimina la entrada y devuelve 204.
- [ ] `npx expo export --platform android` y `--platform ios` compilan sin errores.
