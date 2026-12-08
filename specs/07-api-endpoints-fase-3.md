# SPEC 07 — API endpoints: Fase 3 (gamificación)

**Estado:** implementado  
**Fecha:** 2026-12-08  
**Depende de:** SPEC 05  
**Objetivo:** Crear los endpoints REST de Vercel para el sistema de retos y monedas (gamificación).

---

## Alcance

### Dentro de esta spec

- `GET /api/challenges` — catálogo de retos (público).
- `POST /api/challenges` — crear reto (solo admins).
- `PATCH /api/challenges/[id]` — editar reto (solo admins).
- `DELETE /api/challenges/[id]` — borrar reto (solo admins).
- `GET /api/user-challenges` — retos del usuario autenticado (filtrable por status).
- `POST /api/user-challenges` — unirse a un reto.
- `PATCH /api/user-challenges/[id]` — actualizar progreso o abandonar un reto.
- `GET /api/coins` — saldo de monedas del usuario autenticado (bronce, plata, oro).

### Fuera de esta spec

- **Spec 08:** comunidad (clubs, posts, comentarios, seguidores).
- Lógica de progreso automático en el servidor (el cliente envía el valor; el servidor solo valida y persiste).
- Retos de usuario no-admin (el schema lo soporta, pero la UI no existe todavía).
- Canjear o gastar monedas (no hay tienda en esta fase).
- Estadísticas de retos agregadas.

---

## Modelo de datos

No se crean tablas nuevas. Esta spec usa `challenges`, `user_challenges` y `user_coins` del schema existente.

**Notas de comportamiento importantes:**

- Cuando el handler de `PATCH /api/user-challenges/[id]` actualiza `progress` y este valor alcanza o supera `challenge.target_value`, el handler debe fijar `status = 'completed'` y `completed_at = now()` en la misma sentencia UPDATE. El trigger `trg_award_coins` detecta ese cambio y suma las monedas automáticamente en `user_coins`.
- Si el usuario envía `status = 'abandoned'` directamente, el handler lo acepta sin comprobar el progreso.
- Un reto no puede volver de `completed` o `abandoned` a `active`.

---

## Decisiones de diseño

| Decisión                                                      | Alternativa                        | Motivo                                                                                                         |
| ------------------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| GET de retos es público                                       | Requiere auth                      | Permite mostrar el catálogo en la pantalla de Retos sin login                                                  |
| Retos custom solo para admins                                 | Cualquier usuario                  | La UI de creación no existe; evita retos duplicados o spam                                                     |
| Progreso lo calcula el cliente                                | El servidor lo recalcula           | Mucho más simple; el recálculo automático (libros leídos, entradas de diario…) se aborda en una spec posterior |
| `PATCH /api/user-challenges/:id` gestiona progreso y abandono | Endpoints separados                | Un solo endpoint reduce la superficie de la API; el campo `status` distingue la intención                      |
| `GET /api/coins` es un endpoint separado                      | Embeber monedas en `/api/users/me` | Evita acoplar dominios; el cliente puede pedir las monedas solo cuando las necesita                            |

---

## Plan de implementación

### 1. `GET /api/challenges` y `POST /api/challenges`

Archivo: `api/challenges/index.ts`

**GET** — no requiere autenticación. Acepta:

- `type` (valor del enum `challenge_type`, opcional): filtra por tipo de reto.
- `limit` / `offset` (máx. 50, por defecto 20).

Devuelve:

```json
{
  "items": [
    {
      "id": "uuid",
      "title": "string",
      "description": "string | null",
      "type": "books_count",
      "targetValue": 10,
      "durationDays": 30,
      "isSystem": true,
      "narraTier": "bronce",
      "narraQuantity": 1,
      "createdAt": "ISO date"
    }
  ],
  "total": 5,
  "limit": 20,
  "offset": 0
}
```

**POST** — requiere autenticación y `role = 'admin'` (403 si no). Body:
`{ title, description?, type, targetValue, durationDays?, narraTier?, narraQuantity? }`

Validaciones:

- `title` requerido; si falta, 400.
- `type` debe ser uno de los valores del enum `challenge_type`; si no, 400.
- `targetValue` debe ser entero positivo; si no, 400.

Responde 201 con el reto creado. El campo `is_system` se fija a `false` si el admin es un usuario concreto (`created_by = userId`).

### 2. `PATCH /api/challenges/[id]` y `DELETE /api/challenges/[id]`

Archivo: `api/challenges/[id].ts`

Ambos requieren autenticación y `role = 'admin'` (403 si no).

**PATCH** — acepta cualquier subconjunto de `{ title, description, targetValue, durationDays, narraTier, narraQuantity }`. No permite cambiar `type` (afectaría el progreso ya registrado). 400 si se intenta cambiar `type`. Responde con el reto actualizado. 404 si no existe.

**DELETE** — responde 204. Si hay `user_challenges` activas referenciando el reto, el `ON DELETE CASCADE` del schema las elimina también.

### 3. `GET /api/user-challenges` y `POST /api/user-challenges`

Archivo: `api/user-challenges/index.ts`

Siempre requiere autenticación.

**GET** — devuelve los retos del usuario autenticado. Acepta:

- `status` (`active | completed | failed | abandoned`): filtra por estado.
- `limit` / `offset` (máx. 50, por defecto 20).

Devuelve la lista con el objeto `challenge` embebido:

```json
{
  "items": [
    {
      "id": "uuid",
      "status": "active",
      "progress": 3,
      "startedAt": "ISO date",
      "completedAt": "ISO date | null",
      "challenge": {
        "id": "uuid",
        "title": "string",
        "type": "books_count",
        "targetValue": 10,
        "narraTier": "bronce",
        "narraQuantity": 1
      }
    }
  ],
  "total": 2,
  "limit": 20,
  "offset": 0
}
```

**POST** — body: `{ challengeId }`. Crea una fila con `status = 'active'` y `progress = 0`. Si el usuario ya participa en ese reto, responde 409.

### 4. `PATCH /api/user-challenges/[id]`

Archivo: `api/user-challenges/[id].ts`

Requiere autenticación. Solo el dueño puede editar (403 si es de otro, 404 si no existe).

No se puede modificar un reto ya `completed` o `abandoned`; responde 400 en ese caso.

Body acepta:

- `progress` (entero ≥ 0): actualiza el progreso. Si `progress >= challenge.target_value`, el handler fija `status = 'completed'` y `completed_at = now()` en el mismo UPDATE para activar el trigger de monedas.
- `status = 'abandoned'`: abandona el reto; ignora `progress` si se envía junto.

Responde con la entrada actualizada.

### 5. `GET /api/coins`

Archivo: `api/coins.ts`

Requiere autenticación. Devuelve las tres filas de `user_coins` del usuario (una por tier). Si no tiene monedas de algún tier, devuelve 0:

```json
{
  "bronce": 3,
  "plata": 1,
  "oro": 0
}
```

---

## Criterios de aceptación

- [ ] `npx tsc --noEmit` no da errores con los archivos nuevos.
- [ ] `GET /api/challenges` sin token devuelve el catálogo.
- [ ] `GET /api/challenges?type=books_count` devuelve solo retos de ese tipo.
- [ ] `POST /api/challenges` sin token devuelve 401.
- [ ] `POST /api/challenges` con token de usuario normal devuelve 403.
- [ ] `POST /api/challenges` con token de admin y datos válidos devuelve 201.
- [ ] `PATCH /api/challenges/:id` intentando cambiar `type` devuelve 400.
- [ ] `DELETE /api/challenges/:id` con token de admin elimina el reto y devuelve 204.
- [ ] `POST /api/user-challenges` une al usuario a un reto y devuelve 201.
- [ ] `POST /api/user-challenges` con el mismo reto devuelve 409.
- [ ] `PATCH /api/user-challenges/:id` actualiza el progreso y devuelve la entrada.
- [ ] `PATCH /api/user-challenges/:id` con `progress >= targetValue` cambia el status a `completed`.
- [ ] Al completarse un reto, `GET /api/coins` refleja las monedas añadidas por el trigger.
- [ ] `PATCH /api/user-challenges/:id` con `status = 'abandoned'` abandona el reto.
- [ ] `PATCH /api/user-challenges/:id` sobre un reto `completed` devuelve 400.
- [ ] `PATCH /api/user-challenges/:id` con token de otro usuario devuelve 403.
- [ ] `GET /api/coins` devuelve las tres claves (bronce, plata, oro) aunque alguna sea 0.
- [ ] `npx expo export --platform android` y `--platform ios` compilan sin errores.
