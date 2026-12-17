# SPEC 13 — Importar libros desde Excel sin duplicarlos

**Estado:** implementado; sin migración (usa los trigramas de la `001`)  
**Fecha:** 2026-12-16  
**Depende de:** SPEC 05 (catálogo), el alta de libros por ISBN (`inicio/nuevo-libro`)  
**Objetivo:** Poblar el catálogo con una lista de libros en Excel (título, autor y género, sin ISBN) sin que después se dupliquen cuando un lector escanee el código de barras de uno de ellos.

---

## Decisiones

- **Google Books no sirve para descargar el catálogo entero**: solo permite búsquedas, con cuota y términos de uso que no permiten copiarlo en bloque. Se usa para buscar el ISBN de cada libro de una lista propia.
- **Dos defensas contra duplicados:**
  1. **Antes de importar:** buscar el ISBN de cada fila por título y autor, y revisar a mano lo dudoso.
  2. **Al dar de alta:** si el catálogo ya tiene un libro con el mismo título y autor, la app pregunta antes de crear otro. Si el elegido no tenía ISBN, recibe el escaneado.
- **Mismo libro** (`sameBook`, `api/_bookMatch.ts`): mismo título (con o sin subtítulo, sin mirar mayúsculas, tildes ni signos) y al menos un apellido en común (las palabras de 3 letras o más, sin partículas).
- **Una edición por libro.** Un libro sin ISBN solo puede recibir uno: la primera edición escaneada se queda con él; las demás ediciones se pueden dar de alta como libros aparte («No, es otro libro»).
- **Los datos encontrados solo se guardan con ISBN.** En una fila sin ISBN la editorial o la portada podrían ser de otro libro.

## Script `db/import-books.ts`

```bash
npx tsx db/import-books.ts buscar libros.xlsx [libros-revisado.xlsx]
npx tsx db/import-books.ts importar libros-revisado.xlsx --rama dev
```

- **Entrada:** la primera hoja, con las columnas «Título», «Autor» (o «Autora», «Autor o autora») y «Género» (o «Géneros»), en cualquier orden. Los géneros se escriben por nombre o slug (`genres`), separados por «,», «;» o «/».
- **`buscar`:** una búsqueda por fila en Google Books (`intitle:"…" inauthor:<apellido>`, primero las ediciones en español) y Open Library (`title:"…" author:<apellido>`, prefiriendo ISBN de editoriales en español), con una pausa de 1 s. Escribe el Excel revisado con:

  | Estado | Significado |
  |---|---|
  | Seguro | Mismo título y autor: «ISBN» relleno |
  | Dudoso | Título parecido, o una obra del mismo autor en Open Library con el título original: solo «ISBN sugerido». Si es correcto, cópialo en «ISBN» |
  | No encontrado | Nada parecido |
  | Error al buscar | Algún catálogo no contestó (normalmente, la cuota de Google). Se repite al volver a lanzar |
  | Ya tenía ISBN | La fila ya traía ISBN |

  Si el título exacto no encuentra nada, repite la búsqueda con sus palabras sueltas y el apellido (`loose`), que encuentra títulos con erratas («Bajo la fía luz de octubre») o escritos de otra forma. Con `--repetir-no-encontrados` vuelve a buscar también las filas «No encontrado» de un Excel ya revisado.

  Guarda cada 20 filas y se para tras 5 errores seguidos. Al lanzarlo sobre el Excel revisado solo busca las filas sin estado o con error. Sin `GOOGLE_BOOKS_API_KEY` en `.env.local`, Google responde 429 enseguida.
- **Géneros:** si la fila no trae «Género», `buscar` lo rellena con `genresFromCategories` a partir de las categorías del libro encontrado (las de todas sus ediciones encontradas), que deja en «Categorías encontradas» para revisarlas. Reglas: palabras en inglés y español (`fantasy`/`fantasía` → Fantasía, `detective and mystery stories` → Misterio, `self-help` → Desarrollo personal…), los géneros más repetidos primero y como mucho 3; ficción sin nada más concreto → Contemporánea; en un libro de ficción, «History» cuenta como Novela histórica y «Science» no cuenta. Si las categorías no dan ningún género concreto y el libro está en Google Books, se piden las del volumen («Fiction / Fantasy / Epic»), una petición más. Los «Dudoso» también reciben género: si el libro encontrado no era el bueno, bórralo junto con el ISBN.
- **Título y autor:** en las filas con ISBN se importan el «Título encontrado» y el «Autor encontrado» si son el mismo libro que el del Excel (`sameBook`), porque vienen mejor escritos («Bajo el sol de Kenia», «Manuel Chaves Nogales»). Si el título del Excel no tenía subtítulo, se quita lo que el catálogo añade tras «:» o «(»: «Algún Día, Hoy: Premio Fernando Lara de Novela 2019» se importa como «Algún Día, Hoy». Si no lo son (Open Library con el título original), se quedan los del Excel.
- **`importar`:** exige `--rama` igual a `NEON_BRANCH`. Si hay filas sin título o autor, con ISBN no válido o con un género desconocido, no importa nada y las lista. Las filas repetidas dentro del Excel se saltan. Por cada libro: si ya hay uno con el mismo ISBN, se salta; si `findSimilarBooks` encuentra el mismo libro, se salta o, si estaba sin ISBN y la fila lo trae, se le pone (`giveIsbn`); si no, se crea con sus géneros. El tipo sale del género (`comic`, `manga`/`manhwa`, `novela-grafica`).

- **`importar --solo-con-genero`:** deja fuera las filas sin género y las lista. Como un libro ya importado se salta, si entrara sin género nunca lo recibiría: se importan cuando lo tengan.
- **`portadas --rama dev`:** para los libros del catálogo con ISBN y sin portada, prueba la portada de Open Library de ese ISBN (`covers.openlibrary.org/b/isbn/<isbn>-L.jpg?default=false`, 404 si no la hay) y, si no, la de otra edición del mismo libro (`sameBook`) en Google Books (preferida) u Open Library. Solo cambia portadas vacías. En `dev` encontró 38 de 47.

## API

| Método y ruta | Qué hace |
|---|---|
| `GET /api/books/similar?title=&author=` | Hasta 5 libros del catálogo que son el mismo (`{ items: [{ id, title, author, isbn }] }`). 400 sin título o autor. Sin `Cache-Control`. |
| `POST /api/books/:id/isbn` | Cuerpo como `POST /api/books`, con `isbn` obligatorio. Pone el ISBN al libro si no tenía y rellena solo sus datos vacíos. 200 `{ id }`; 404 si no existe; 409 si ya tenía ISBN o si otro libro lo tiene (`id` de ese libro); 429 con el límite `book-create`. |

`findSimilarBooks` filtra con trigramas (`title % t` para títulos parecidos, `t <% title` para el título dentro de uno más largo) y decide con `sameBook`.

## App

En «Dar de alta un libro», al pulsar «Dar de alta» se pide `similar`. Si hay coincidencias aparece «¿Es alguno de estos libros?» con:

- «Es este»: abre su ficha y, si el formulario tiene ISBN y el libro no, antes llama a `addIsbn`. Un 409 también abre la ficha.
- «No, es otro libro»: lo crea como antes.
- «Volver al formulario».

Si la comprobación falla por la red, el libro se crea igualmente.

## Pruebas

`book-match.test.ts`, `import-books.test.ts`, `api-books-similar.test.ts` y los casos nuevos de `add-book.test.tsx`.
