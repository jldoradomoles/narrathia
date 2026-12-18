# Importar los libros del Excel: pasos pendientes

Guía para terminar la importación de `references/libros-para-importar-revisado.xlsx`: completar `dev` y pasar los libros a producción (`main`). El script y sus reglas están explicados en `specs/13-importar-libros.md`.

**Situación a 2026-12-18:** hecho. `main` tiene los 421 libros de `dev` (405 con ISBN, 394 con portada, 0 sin género, notas vacías) y 602 géneros; los 7 libros de prueba del seed se quedaron fuera. `MAIN_DATABASE_URL` ya no está en `.env.local`. Solo faltan los 14 libros sin género (ver abajo).

## Plan para el 2026-12-18: pasar los libros a `main` copiándolos de `dev`

Los libros no se vuelven a importar desde el Excel: se copian de `dev` a `main` con `db/copy-books.ts`. Así pasan tal como están en `dev`: con las portadas encontradas, la sinopsis de «Amapolas en octubre» cambiada desde el panel y los mismos ids. No hace falta la cuota de Google Books, así que se puede hacer a cualquier hora. Son unos 10 minutos.

El script copia solo `books` y `book_genres`, en una sola transacción: si algo falla, `main` se queda como estaba. Deja fuera los libros de prueba del seed, salvo los que la importación completó con ISBN, y en `main` las notas empiezan vacías (las de `dev` salen de reseñas de prueba). `.env.local` sigue apuntando a `dev` todo el tiempo: `main` solo se usa a través de `MAIN_DATABASE_URL`.

1. **Cadena de conexión de `main`.** En la consola de Neon (proyecto `narrathia`), elige la rama **main**, pulsa **Connect** y copia la cadena que empieza por `postgresql://`. Comprueba que es de `main`: no la confundas con la de `dev` (`ep-sweet-grass-…`). Añade al final de `.env.local` esta línea, sin tocar las demás:
   ```
   MAIN_DATABASE_URL="<la cadena de conexión de main>"
   ```
2. **Ver qué copiaría, sin cambiar nada:**
   ```bash
   npx tsx db/copy-books.ts
   ```
   Muestra los dos hosts (origen `dev`, destino `main`; compruébalos) y lo que copiaría. Con `main` vacía, la prueba del 2026-12-17 dio: **421 libros (405 con ISBN y 394 con portada) y 602 géneros; 7 libros de prueba fuera**. Si sale «No se copia nada», no sigas: lee los motivos que da.
3. **Copiar:**
   ```bash
   npx tsx db/copy-books.ts --copiar
   ```
   Al terminar dice cuántos libros tiene `main`: deben ser **421, 405 con ISBN, 394 con portada y 0 sin género**. Si lo lanzas otra vez, no duplica nada: dice «main ya tiene todos los libros».
4. **Comprobar desde Neon** (opcional). En el SQL Editor, con la rama `main`:
   ```sql
   SELECT count(*) AS libros, count(isbn) AS con_isbn, count(cover_url) AS con_portada FROM books;
   SELECT synopsis FROM books WHERE title = 'Amapolas en octubre';  -- la sinopsis editada en dev
   ```
5. **Quitar `MAIN_DATABASE_URL` de `.env.local`.** Así ningún script toca `main` por accidente. Comprueba que `NEON_BRANCH` sigue siendo `"dev"`.
6. Actualiza la «Situación» de este archivo con las cifras de `main` y haz un commit.

Los pasos 5 a 10 de abajo (importar en `main` desde el Excel) quedan como alternativa: ya no hacen falta. Tampoco hay que buscar portadas en `main`. Las 11 que no se encontraron en ningún catálogo siguen sin portada; se pueden poner desde el panel de administración.

**Los 14 libros sin género, más adelante:** impórtalos en `dev` (pasos 3 y 4) y repite este plan. Solo copiará esos 14; los demás saldrán en «Ya estaban en main».

---

**Situación a 2026-12-17:** los pasos 1 a 4 están hechos; `dev` está completo (421 libros del Excel; 11 con ISBN no tienen portada en ningún catálogo). Falta pasar los libros a `main` (ver el plan de arriba). Los 5 «Error al buscar» quedaron como 4 «Dudoso» (packs de los que solo se encontró un volumen: sin ISBN) y 1 «No encontrado».

**Situación a 2026-12-16 (antes de empezar):**

| | `dev` | `main` |
|---|---|---|
| Libros importados | 420 de 434 (faltan los 14 sin género) | Ninguno |
| Con ISBN / con portada | 389 / 378 de 427 (incluye 8 libros de prueba del seed) | — |

- En el Excel quedan 5 filas en «Error al buscar» (packs y trilogías): la cuota diaria de Google Books se agotó.
- 10 libros de `dev` quedaron sin buscar portada por el mismo motivo.
- Los 14 libros sin género (`references/libros-sin-genero.xlsx`) **quedan fuera de este proceso**: el script los salta con `--solo-con-genero` y se importarán más adelante (ver el final).

> **La cuota de Google Books se renueva a las 9:00 (hora de España).** Los pasos 2, 4 y 8 la necesitan, así que hazlos a partir de esa hora.

Todos los comandos se lanzan desde la carpeta del proyecto. Mientras el script lee o escribe un Excel, tenlo **cerrado** en Excel o LibreOffice: si está abierto, el script no puede guardarlo (error `EBUSY`).

---

## Antes de empezar (se puede hacer sin cuota)

### 1. Revisar los «Dudoso»

Abre `references/libros-para-importar-revisado.xlsx` y filtra la columna **Estado** por «Dudoso» (hay 22). En cada uno, compara «Título encontrado» y «Autor encontrado» con tu libro:

- **Si es el mismo libro**, copia el «ISBN sugerido» en la columna **ISBN**. Así entrará con su portada y sus datos.
- **Si no lo es**, deja **ISBN** vacío. El libro entrará solo con título, autor y género. Si el género que puso la búsqueda no encaja, cámbialo o bórralo.

Hay tres casos en los que el resultado encontrado **no** es el libro: «Adiestrar la mente» (sale uno de Ringu Tulku), «Tierras de sangre» y «Sororidad».

Guarda y cierra el archivo.

---

## Completar `dev` (a partir de las 9:00)

### 2. Repetir las búsquedas que fallaron

```bash
npx tsx db/import-books.ts buscar references/libros-para-importar-revisado.xlsx
```

Solo vuelve a buscar las filas en «Error al buscar» (son 5). Si alguna sale como «Dudoso», revísala como en el paso 1. Si vuelve a salir «Error al buscar», puedes dejarla así: entrará sin ISBN.

### 3. Importar en `dev` lo que falta

Comprueba que `.env.local` tiene `NEON_BRANCH="dev"` y lanza:

```bash
npx tsx db/import-books.ts importar references/libros-para-importar-revisado.xlsx --rama dev --solo-con-genero
```

Lo que verás:

- Los libros que ya estaban salen como «Ya estaban». No se duplican.
- Los que ahora tienen ISBN y estaban sin él salen como «Completados con ISBN»: reciben el ISBN, la portada y los datos que les faltaban.
- Los 14 libros sin género salen como «sin género: se deja para más adelante». Es lo esperado.

Si el script lista filas con un ISBN no válido o un género desconocido, **no importa nada**. Corrige esas filas en el Excel y vuelve a lanzarlo.

### 4. Portadas en `dev`

```bash
npx tsx db/import-books.ts portadas --rama dev
```

Busca portada solo para los libros con ISBN y sin portada, y no toca las demás. Los que acaben en «Por repetir» se pueden reintentar más tarde con el mismo comando.

---

## Pasar los libros a producción (`main`)

La rama `main` ya tiene todo lo que la importación necesita: la tabla de géneros y los índices de trigramas de la migración `001`. La importación **solo lee el Excel**: los libros de prueba de `dev` no pasan a producción.

### 5. Guardar una copia de `.env.local`

```bash
cp .env.local .env.local.dev
```

`.env.local.dev` es solo una copia de seguridad. **No la subas a git.**

### 6. Apuntar `.env.local` a `main`

1. En la consola de Neon (proyecto `narrathia`), elige la rama **main**, pulsa **Connect** y copia la cadena de conexión. Es la que empieza por `postgresql://`.
2. En `.env.local`, cambia **solo** estas dos líneas:
   ```
   DATABASE_URL="<la cadena de conexión de main>"
   NEON_BRANCH="main"
   ```
   No hace falta tocar nada más: `GOOGLE_BOOKS_API_KEY` y las variables `EXPO_PUBLIC_…` se quedan igual.
3. Comprueba que estás en `main`:
   ```bash
   npx tsx db/verify.ts
   ```
   Debe listar las tablas sin errores.

### 7. Importar en `main`

```bash
npx tsx db/import-books.ts importar references/libros-para-importar-revisado.xlsx --rama main --solo-con-genero
```

Si `.env.local` no apunta a `main`, el script se niega y no cambia nada. Como `main` está vacía, todos los libros saldrán como «Nuevos», unos 420. Los 12 libros repetidos del Excel y los 14 sin género se saltan.

### 8. Portadas en `main`

```bash
npx tsx db/import-books.ts portadas --rama main
```

Si quedan «Por repetir» porque se agotó la cuota, repite este comando otro día. Antes de hacerlo, apunta `.env.local` a `main` de nuevo, como en el paso 6.

### 9. Comprobar `main`

En el **SQL Editor** de Neon, con la rama `main` seleccionada:

```sql
SELECT count(*) AS libros, count(isbn) AS con_isbn, count(cover_url) AS con_portada FROM books;

-- Debe dar 0: todos los libros importados tienen género.
SELECT count(*) FROM books b WHERE NOT EXISTS (SELECT 1 FROM book_genres bg WHERE bg.book_id = b.id);
```

### 10. Volver a dejar `.env.local` en `dev`

```bash
cp .env.local.dev .env.local
npx tsx db/verify.ts
```

Comprueba que `.env.local` vuelve a tener `NEON_BRANCH="dev"`. **Este paso es importante:** el seed y los demás scripts de `db/` dan por hecho que trabajan contra `dev`.

---

## Más adelante

- **Los 14 libros sin género:** rellena la columna **Género** de `references/libros-sin-genero.xlsx` con los nombres de la hoja «Géneros válidos» (varios, separados por comas). Después pásalos a la columna **Género** de `libros-para-importar-revisado.xlsx`: «Fila» es el número de fila de cada uno. También se lo puedes pedir a Claude, que los busca por título y solo rellena celdas vacías. Por último, repite los pasos 3 y 4 (en `dev`) y 6 a 10 (en `main`). Solo entrarán esos 14: los demás saldrán como «Ya estaban».

  No los importes desde `libros-sin-genero.xlsx`: varios entrarían sin portada ni páginas, porque ese archivo no guarda esos datos.
- **Libros que se queden sin ISBN:** si más adelante pones su ISBN en el Excel, los mismos pasos los completan. El script no duplica: completa los que estaban sin ISBN e importa los nuevos.
- **Despliegue de la API:** para que la app pregunte «¿Es alguno de estos libros?» al dar de alta un libro (`GET /api/books/similar` y `POST /api/books/:id/isbn`), hay que hacer push y que Vercel regenere el Preview. Production sigue sin `CLERK_SECRET_KEY` (ver `CLAUDE.md`).
