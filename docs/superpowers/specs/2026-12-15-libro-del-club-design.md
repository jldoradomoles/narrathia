# Libro del club: elegir la lectura actual y ver el historial

Fecha: 2026-12-15 · Estado: aprobado (opción B)

## Intención

Que el club tenga una lectura común visible: el administrador elige desde la app qué libro lee el club, y los libros anteriores quedan en un historial.

## Lo que verá la persona

- **Ficha del club:** bajo «Leyendo ahora», el administrador ve «Cambiar libro» (o «Elegir libro» si no hay ninguno, en lugar del bloque del libro). Los demás solo ven el libro.
- **`comunidad/club/[id]/libro`** («Libro del club»): buscador del catálogo por título o autor (al enviar la búsqueda, como en Descubrir). Sin búsqueda, lista los libros mejor valorados. Cada resultado muestra portada, título y autor.
  - Al tocar uno: «¿Leer "<título>" en el club?» (Leer / Cancelar). Al confirmar, pasa a ser el actual con inicio hoy y se vuelve a la ficha.
  - Si hay libro actual, «Dejar sin libro» lo cierra sin elegir otro (con confirmación).
  - «¿No lo encuentras? Añádelo al catálogo» lleva al alta de libros (`/inicio/nuevo-libro`).
- **«Libros leídos en el club»** en la ficha, bajo las acciones: los anteriores, del más reciente al más antiguo, con su mes de inicio («Cien años de soledad · noviembre 2026»). Se muestran los 5 últimos. Tocar uno abre la ficha del libro (`/biblioteca/[id]`). Sin libros anteriores, la sección no aparece.

## API

- **`PUT /api/clubs/:id/current-book`** `{ bookId: string | null }`, solo administradores (el creador lo es):
  - Si `bookId` ya es el actual, no cambia nada.
  - Si no, en una transacción: cierra el actual (`is_current = false`, `end_date = hoy` si no tenía) y, si `bookId` no es null, crea la entrada nueva (`is_current = true`, `start_date = hoy`, `added_by` = quien llama).
  - 404 si el club o el libro no existen; 403 si no es administrador; 400 si `bookId` no es texto ni null.
  - Responde con la ficha del club (como `GET /api/clubs/:id`).
- **`POST /api/clubs/:id/books`** pasa a exigir ser administrador (antes bastaba con ser miembro).
- El historial se lee con `GET /api/clubs/:id/books` (ya existe; los no actuales son el historial).
- No hace falta migración.

## Approaches

1. **Historial en la ficha (elegida, B).** Da sentido al club con el tiempo; casi todo existe en la API.
2. **Solo «Leyendo ahora» (A).** Más sencillo, pero se pierde lo leído.

## Decisiones del constructor

- El historial muestra los 5 últimos; si hiciera falta más, se añadiría «Ver todos».
- Sin búsqueda se sugieren los libros mejor valorados.
- Cambiar de libro no publica nada en el muro.
