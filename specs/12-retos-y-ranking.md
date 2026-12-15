# SPEC 12 — Pestaña Retos y ranking de Narras

**Estado:** implementado; migración aplicada en `dev` y `main`  
**Fecha:** 2026-12-15  
**Depende de:** SPEC 06 (retos y monedas), SPEC 08 (clubs), SPEC 09 (foro)  
**Objetivo:** Sustituir el «Muy pronto» de la pestaña Retos por los retos de lectura y el ranking de Narras de `references/views/retos.png`, con datos reales de la base de datos.

---

## Decisiones

- **Progreso mixto.** Los retos que se pueden medir con los datos (géneros, número de libros, páginas, reseñas, clubs) se calculan solos. Los demás («ambientada en otro país», «tiene adaptación») son *manuales*: el lector elige qué libros leídos los cumplen.
- **Sin «unirse».** Todos los retos de la pestaña están activos para todos. Los normales cuentan todo lo leído; los mensuales, solo lo del mes.
- **Narras = retos + actividad.** Puntúan las Narras de cada reto completado (`narra_quantity`), 1 por libro terminado y 1 por día con algún mensaje o comentario en el foro o en un club. Se suman al pedir el ranking, sin tabla propia, así que «Mensual» solo filtra por fechas.
- **Mi grupo** = el lector y quienes comparten algún club con él.

## Modelo de datos (migración `004-challenges.sql`)

- `challenges.type`: de enum a `TEXT` con CHECK. Tipos nuevos: `new_genre`, `genre_books`, `club_books`, `club_posts` y `manual`.
- `challenges`: `slug` (único), `audience` (`todos` | `expertos` | `club`; nulo = no sale en la pestaña), `is_monthly`, `genre_slugs`, `art` y `sort_order`.
- `user_challenges.period` (`YYYY-MM` en los mensuales, `''` en los demás), único con `(user_id, challenge_id)`.
- `challenge_books (user_id, challenge_id, period, book_id)`: los libros de los retos manuales.
- `award_coins_on_challenge` también actúa en `INSERT`.
- Diez retos de sistema: cuatro «Para todos» (los del diseño), cuatro «Lectores expertos» y dos «Club de lectura».

## API

| Método y ruta | Qué hace |
|---|---|
| `GET /api/challenge-board?today=YYYY-MM-DD` | Retos de la pestaña con `progress`, `target`, `status`, `reward`, `manual`… Registra los recién completados. |
| `GET /api/challenge-board/:id?today=` | Un reto y sus libros elegidos (`books`). 404 si no está en la pestaña. |
| `POST /api/challenge-board/:id/books?today=` `{ bookId }` | Añade un libro a un reto manual. 400 si el reto no es manual, si el libro no está `finished` o, en un mensual, si no se terminó ese mes. |
| `DELETE /api/challenge-board/:id/books/:bookId?today=` | Quita el libro del periodo actual (204). |
| `GET /api/ranking?scope=general\|group\|monthly[&month=YYYY-MM]` | Los 20 primeros y el lector (`rank`, `displayName`, `avatarUrl`, `narras`, `isMe`). |

El progreso lo calcula `challengeProgress` (`api/_challenges.ts`), una función pura con pruebas propias.

## App

- `app/(tabs)/retos/index.tsx`: selector Retos | Ranking, como el de Comunidad.
- `ChallengeBoard`: chips por público y tarjetas con ilustración, «Reto mensual», barra `progreso/objetivo` o «Completado», moneda con `+N` y flecha.
- `retos/[id]`: ficha con cómo se cuenta el reto; en los manuales, «Tus libros para este reto», «Elegir libro» y quitar libros.
- `Ranking`: chips General / Mi grupo / Mensual, podio de tres con coronas, filas desde el 4.º (con «···» si el lector está más abajo) y la tarjeta desplegable «¿Cómo consigo Narras?».

## Retos creados por los lectores (migración `005-user-challenges.sql`)

- Chip «De la comunidad» con los retos de los lectores. El botón «Crear reto» (`retos/nuevo`) está encima de las tarjetas, sea cual sea el chip. Los retos son públicos: cualquiera los ve y los hace.
- Tipos: «Libros de un género» (`genre_books`, 1–3 géneros, objetivo 1–50) y «Géneros distintos» (`genre_variety`, objetivo 2–20). Se cuentan solos, como los de Narrathia.
- Duración de 1, 2 o 3 meses: cuenta lo terminado entre `starts_on` (día de creación) y `ends_on` (mismo día, 1–3 meses después). Pasada esa fecha, el reto deja de salir.
- Narras: 1 por cada 5 del objetivo (cada género cuenta como un libro), mínimo 1.
- Límite: un reto por persona y mes natural (429).
- Borrado: quien lo crea, mientras nadie más lo haya completado (si no, se perderían sus Narras); un administrador, siempre.
- Endpoints: `POST /api/challenge-board` y `DELETE /api/challenge-board/:id`.

## Pendiente

- Aplicar la `005` en `main` antes de desplegar en producción.
- No hay moderación de los títulos y descripciones de los retos de la comunidad, más allá de que un administrador puede borrarlos por la API.

- La tarjeta «Mis retos» de Perfil sigue leyendo `user-challenges?status=active`; debería mostrar los retos de la pestaña en curso.
- El ranking suma las Narras de todos los usuarios en cada petición. Si crece mucho, conviene guardarlas en una tabla o en una vista materializada.
