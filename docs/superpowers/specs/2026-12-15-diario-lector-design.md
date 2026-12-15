# Diario lector con datos reales — diseño

## Para qué

«Mi diario lector» (`app/(tabs)/inicio/diario.tsx`) enseña datos de ejemplo (`DIARY` de `src/data/sample.ts`). Debe enseñar los del usuario: sus opiniones de cada libro, libros leídos, páginas leídas y días, mes a mes, con flechas que funcionen y cifras acumuladas.

## Decidido con el usuario

- **Acumulado estilo B:** cada cifra muestra lo del mes elegido y, debajo, el total acumulado hasta el final de ese mes («3» grande, «14 en total» debajo).
- **Días:** «días leyendo» sustituye a «días seguidos» (no hay registro diario con el que calcular una racha).
- Se quitan el botón «+» y el enlace «Ver todas», que no hacían nada.

## Enfoques considerados

1. **Endpoint de resumen en la API (elegido):** `GET /api/diary/summary?month=YYYY-MM` calcula las cifras en SQL. Una petición por mes, poca carga en el móvil.
2. Calcularlo en la app con `useLibrary()`: no trae `page_count` ni la fecha de las reseñas, y lee la biblioteca entera para cada pantalla.
3. Usar la tabla `diary_entries`: está vacía y la app no escribe en ella; no refleja las opiniones.

## Reglas de cálculo (servidor, `api/router.ts`)

- **Libros leídos:** `user_books` del usuario con `status = 'finished'` y `end_date` en el mes (total: `end_date` ≤ último día del mes). Los terminados sin fecha de fin no cuentan (no se pueden situar en un mes).
- **Páginas leídas:** suma de `books.page_count` (nulo = 0) de esos mismos libros.
- **Días leyendo:** días distintos cubiertos por `[start_date, end_date]` de los libros terminados y `[start_date, hoy]` de los que están en lectura (`status = 'reading'`); sin `start_date` no cuentan. Mes: días de ese mes hasta hoy; total: días hasta el final del mes (o hasta hoy). «Hoy» = `CURRENT_DATE` del servidor.
- **Opiniones del mes:** reseñas del usuario cuya fecha (`user_books.end_date`, o si no hay, el día de `reviews.updated_at`) cae en el mes; más recientes primero. *(Decisión propia: así también aparecen las opiniones de libros aún en lectura.)*
- `month` inválido o ausente → 400.

Respuesta:

```json
{
  "month": "2026-11",
  "books": { "month": 3, "total": 14 },
  "pages": { "month": 842, "total": 4120 },
  "days":  { "month": 20, "total": 133 },
  "reviews": [
    { "id": "r1", "rating": 4, "body": "…", "date": "2026-11-20",
      "book": { "id": "b1", "title": "…", "author": "…", "coverUrl": null } }
  ]
}
```

## App

- Hook `useDiaryMonth(month)` en `src/api/diary.ts` sobre `useApiGet`; `useRefreshOnFocus` en la pantalla.
- La pantalla abre en el mes actual (local). Flechas: «Mes anterior» siempre activa; «Mes siguiente» desactivada en el mes actual.
- Título del mes con mayúscula inicial («Noviembre 2026»), a partir de `formatClubMonth`.
- Tarjetas: «libros leídos», «páginas leídas», «días leyendo», con «N en total» debajo.
- Sección «Opiniones del mes»: portada (`Cover` con `coverUrl` / `coverColors`), título, autor, fecha («20 nov»), texto y estrellas. Al pulsar, `/biblioteca/<id>`. Sin opiniones: «Este mes no hay opiniones.»
- Cargando: indicador en la tarjeta; error: «No se pudo cargar tu diario» + «Reintentar». El mes y las flechas se ven siempre.
- `DIARY` sale de `sample.ts`.

## Fuera de alcance

Crear entradas de diario, rachas de días seguidos, guardar la página actual.
