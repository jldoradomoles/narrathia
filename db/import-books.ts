// Imports a list of books (an Excel file with título, autor and género) into the catalogue, in two steps:
//
//   1. npx tsx db/import-books.ts buscar libros.xlsx [libros-revisado.xlsx]
//      Looks each book up by title and author in Google Books and Open Library and writes a copy with its
//      ISBN and an «Estado» column: «Seguro» (ISBN filled in), «Dudoso» (only «ISBN sugerido»: review it
//      and copy it into «ISBN» if it is right) or «No encontrado». Nothing is written to the database.
//      It can be run again on its own output: it only looks up the rows without «Estado» or with an error
//      (and the «No encontrado» with --repetir-no-encontrados). When the exact title finds nothing, it tries
//      the title's words anywhere (finds titles with typos or worded differently).
//      It also fills an empty «Género» with the app genres of the categories found (Google Books, Open Library),
//      kept in «Categorías encontradas» to review them.
//
//   2. npx tsx db/import-books.ts importar libros-revisado.xlsx --rama dev
//      Adds the books to the database of DATABASE_URL (.env.local), which must be the branch NEON_BRANCH
//      named by --rama. Rows with ISBN take the found title and author if they are the same book (they are
//      better written). A book already in the catalogue (same ISBN, or same title and author) is not added
//      again: if it had no ISBN and the row has one, it gets it. With --solo-con-genero the rows without genre
//      are left out, to import them once they have one (an existing book is skipped, it would never get it).
//
//   3. npx tsx db/import-books.ts portadas --rama dev
//      Looks for a cover for the catalogue books that have an ISBN but none: Open Library's for that ISBN,
//      or else another edition of the same book in Google Books or Open Library. Only empty covers change.
import { neon } from '@neondatabase/serverless';
import * as dotenv from 'dotenv';
import ExcelJS from 'exceljs';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { googleCategories, openLibraryCover, searchByTitle, type Candidate } from '../api/_bookLookup';
import { findSimilarBooks, giveIsbn, sameBook } from '../api/_bookMatch';
import {
  classify, coverOf, findColumns, GENRE_NAMES, genresFromCategories, OUTPUT_HEADINGS, rowsToImport, STATUS, type ColumnKey,
} from './import-books-lib';

dotenv.config({ path: resolve(process.cwd(), '.env.local') });

const PAUSE_MS = 1000; // Open Library asks for at most one request a second.
const SAVE_EVERY = 20; // Rows between saves, so an interrupted search keeps what it found.
const MAX_ERRORS_IN_A_ROW = 5; // Likely the daily quota of Google Books: stop and run again later.

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function fail(message: string): never {
  console.error(`❌ ${message}`);
  process.exit(1);
}

/** Headings and rows of the first sheet, as the text Excel shows. */
async function readSheet(file: string): Promise<{ headings: string[]; rows: string[][] }> {
  if (!existsSync(file)) fail(`No existe el archivo ${file}.`);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(file);
  const sheet = workbook.worksheets[0];
  if (!sheet) fail('El Excel no tiene hojas.');
  const width = sheet.getRow(1).cellCount;
  const read = (r: ExcelJS.Row) => Array.from({ length: width }, (_, i) => r.getCell(i + 1).text.trim());
  const headings = read(sheet.getRow(1));
  const rows: string[][] = [];
  for (let r = 2; r <= sheet.rowCount; r++) rows.push(read(sheet.getRow(r)));
  return { headings, rows };
}

const FILLS: Record<string, string> = {
  [STATUS.sure]: 'FFC6EFCE',
  [STATUS.had]: 'FFC6EFCE',
  [STATUS.doubtful]: 'FFFFEB9C',
  [STATUS.notFound]: 'FFFFC7CE',
  [STATUS.error]: 'FFD9D9D9',
};

async function writeSheet(file: string, rows: string[][]) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Libros', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.addRow([...OUTPUT_HEADINGS]).font = { bold: true };
  const statusColumn = OUTPUT_HEADINGS.indexOf('Estado') + 1;
  for (const values of rows) {
    const row = sheet.addRow(values);
    const fill = FILLS[values[statusColumn - 1]];
    if (fill) row.getCell(statusColumn).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fill } };
  }
  sheet.columns.forEach((c, i) => (c.width = [40, 28, 24, 16, 16, 16, 40, 28, 22, 9, 7, 7, 30, 50, 12, 50][i] ?? 15));
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: OUTPUT_HEADINGS.length } };
  await workbook.xlsx.writeFile(file);
}

async function search(input: string, output: string, retryNotFound: boolean) {
  const { headings, rows } = await readSheet(input);
  let col: ReturnType<typeof findColumns>;
  try { col = findColumns(headings); } catch (e: any) { fail(e.message); }
  const get = (row: string[], key: ColumnKey) => (col[key] === undefined ? '' : row[col[key]!] ?? '');
  // Every row in the output layout, keeping what an earlier run (or the person) wrote.
  const out = rows
    .filter((row) => row.some(Boolean))
    .map((row) => [
      get(row, 'title'), get(row, 'author'), get(row, 'genre'), get(row, 'isbn'), get(row, 'status'),
      get(row, 'suggested'), get(row, 'foundTitle'), get(row, 'foundAuthor'), get(row, 'publisher'),
      get(row, 'pages'), get(row, 'year'), get(row, 'language'), get(row, 'cover'), get(row, 'synopsis'),
      get(row, 'source'), get(row, 'categories'),
    ]);
  const again = (status: string) => !status || status === STATUS.error || (retryNotFound && status === STATUS.notFound);
  const pending = out.filter((r) => !r[3] && again(r[4]) && r[0] && r[1]);
  for (const r of out) if (r[3] && !r[4]) r[4] = STATUS.had;
  console.log(`🔎 ${pending.length} libros por buscar (de ${out.length}). Se guarda en ${output}\n`);

  let errorsInARow = 0;
  let done = 0;
  for (const r of pending) {
    const [title, author] = r;
    let { candidates, certain } = await searchByTitle(title, author);
    let result = classify({ title, author }, candidates);
    if (result.status === STATUS.notFound && certain) {
      // The exact title found nothing (a typo, a different wording): try its words anywhere.
      await sleep(PAUSE_MS);
      ({ candidates, certain } = await searchByTitle(title, author, { loose: true }));
      result = classify({ title, author }, candidates);
    }
    if (result.status === STATUS.notFound && !certain) {
      r[4] = STATUS.error;
      errorsInARow++;
    } else {
      errorsInARow = 0;
      r[4] = result.status;
      if (result.status !== STATUS.notFound) {
        const m = result.match;
        r[3] = result.status === STATUS.sure ? m.isbn : '';
        r[5] = m.isbn;
        r[6] = m.title;
        r[7] = m.author;
        r[8] = m.publisher ?? '';
        r[9] = m.pageCount ? String(m.pageCount) : '';
        r[10] = m.publishedDate?.slice(0, 4) ?? '';
        r[11] = m.language ?? '';
        r[12] = m.coverUrl ?? '';
        r[13] = m.synopsis ?? '';
        r[14] = m.source === 'google' ? 'Google Books' : 'Open Library';
        const categories = await categoriesOf({ title, author }, m, candidates);
        r[15] = categories.join(' | ').slice(0, 1000);
        const genres = genresFromCategories(categories);
        if (!r[2] && genres.length) r[2] = genres.map((g) => GENRE_NAMES[g]).join(', ');
      }
    }
    done++;
    console.log(`${String(done).padStart(5)}/${pending.length}  ${r[4].padEnd(15)} ${title} · ${author}`);
    if (done % SAVE_EVERY === 0) await writeSheet(output, out);
    if (errorsInARow >= MAX_ERRORS_IN_A_ROW) {
      console.log('\n⚠️  Varias búsquedas seguidas han fallado (¿cuota de Google Books agotada?). Me detengo.');
      console.log(`   Vuelve a ejecutar más tarde con: npx tsx db/import-books.ts buscar ${output}`);
      break;
    }
    await sleep(PAUSE_MS);
  }
  await writeSheet(output, out);

  const count = (s: string) => out.filter((r) => r[4] === s).length;
  console.log(`\n✓ Guardado ${output}`);
  console.log(`  Seguros: ${count(STATUS.sure)} · Ya tenían ISBN: ${count(STATUS.had)} · Dudosos: ${count(STATUS.doubtful)}` +
    ` · No encontrados: ${count(STATUS.notFound)} · Errores: ${count(STATUS.error)}`);
  console.log('  Revisa los «Dudoso»: si el «ISBN sugerido» es el del libro, cópialo en la columna «ISBN».');
}

/**
 * The categories of the found book: those of every edition found that is the same book (or has its ISBN),
 * and, if they give no genre, the full categories of its Google Books volume (one more request).
 */
async function categoriesOf(row: { title: string; author: string }, match: Candidate, candidates: Candidate[]) {
  const same = candidates.filter((c) => c === match || c.isbn === match.isbn || sameBook(row, c));
  const categories = [...new Set(same.flatMap((c) => c.categories))];
  if (genresFromCategories(categories).filter((g) => g !== 'contemporanea').length) return categories;
  const volume = same.find((c) => c.volumeId);
  if (!volume?.volumeId) return categories;
  await sleep(PAUSE_MS);
  return [...new Set([...categories, ...(await googleCategories(volume.volumeId))])];
}

/** The database of DATABASE_URL, once --rama says it is the branch NEON_BRANCH names. */
function database(branch: string | undefined) {
  if (!process.env.DATABASE_URL) fail('DATABASE_URL no está definida en .env.local.');
  if (!branch) fail('Indica la rama de Neon con --rama (por ejemplo, --rama dev).');
  if (process.env.NEON_BRANCH !== branch) {
    fail(`.env.local apunta a la rama «${process.env.NEON_BRANCH ?? '(sin definir)'}», no a «${branch}». No cambio nada.`);
  }
  return neon(process.env.DATABASE_URL);
}

async function findCovers(branch: string | undefined) {
  const sql = database(branch);
  const books = (await sql`
    SELECT id, title, author, isbn FROM books WHERE isbn IS NOT NULL AND cover_url IS NULL ORDER BY title
  `) as { id: string; title: string; author: string; isbn: string }[];
  console.log(`🖼️  ${books.length} libros con ISBN y sin portada en la rama ${branch}…\n`);
  const tally = { openLibrary: 0, otherEdition: 0, none: 0, error: 0 };
  for (const book of books) {
    const label = `${book.title} · ${book.author}`;
    let cover = await openLibraryCover(book.isbn);
    let from = 'Open Library, mismo ISBN';
    if (!cover) {
      const asked = cover === null;
      await sleep(PAUSE_MS);
      const { candidates, certain } = await searchByTitle(book.title, book.author);
      cover = coverOf(book, candidates);
      from = 'otra edición';
      if (!cover && !(asked && certain)) {
        tally.error++;
        console.log(`! ${label} (no se pudo preguntar: vuelve a lanzarlo más tarde)`);
        await sleep(PAUSE_MS);
        continue;
      }
    }
    if (cover) {
      await sql`UPDATE books SET cover_url = ${cover} WHERE id = ${book.id} AND cover_url IS NULL`;
      if (from === 'otra edición') tally.otherEdition++;
      else tally.openLibrary++;
      console.log(`✓ ${label} (${from})`);
    } else {
      tally.none++;
      console.log(`· ${label} (ningún catálogo tiene portada)`);
    }
    await sleep(PAUSE_MS);
  }
  console.log(`\n✓ Hecho. De Open Library: ${tally.openLibrary} · De otra edición: ${tally.otherEdition}` +
    ` · Sin portada en ningún catálogo: ${tally.none} · Por repetir: ${tally.error}`);
}

async function importBooks(file: string, branch: string | undefined, requireGenre: boolean) {
  const sql = database(branch);
  const genres = (await sql`SELECT slug, name FROM genres`) as { slug: string; name: string }[];
  const { headings, rows } = await readSheet(file);
  let parsed: ReturnType<typeof rowsToImport>;
  try { parsed = rowsToImport(headings, rows, genres, { requireGenre }); } catch (e: any) { fail(e.message); }
  const { books, problems, repeated, withoutGenre } = parsed;
  if (problems.length) {
    console.error('❌ Corrige estas filas del Excel antes de importar (no se ha importado nada):\n');
    for (const p of problems) console.error(`   ${p}`);
    console.error(`\n   Géneros válidos: ${genres.map((g) => g.name).sort().join(', ')}`);
    process.exit(1);
  }
  for (const r of repeated) console.log(`↷ ${r}`);
  for (const r of withoutGenre) console.log(`… ${r} (sin género: se deja para más adelante)`);
  console.log(`📚 Importando ${books.length} libros en la rama ${branch}…\n`);

  const tally = { added: 0, completed: 0, already: 0 };
  for (const book of books) {
    const label = `Fila ${book.line}: ${book.title} · ${book.author}`;
    if (book.isbn) {
      const same = await sql`SELECT id FROM books WHERE isbn = ${book.isbn} LIMIT 1`;
      if (same.length) {
        tally.already++;
        console.log(`= ${label} (ya estaba, mismo ISBN)`);
        continue;
      }
    }
    const similar = await findSimilarBooks(sql, book.title, book.author);
    if (similar.length) {
      const withoutIsbn = similar.find((s) => !s.isbn);
      if (book.isbn && withoutIsbn) {
        const done = await giveIsbn(sql, withoutIsbn.id, { ...book, isbn: book.isbn });
        if (done.result === 'done') {
          tally.completed++;
          console.log(`+ ${label} (ya estaba sin ISBN: se le pone)`);
          continue;
        }
      }
      tally.already++;
      console.log(`= ${label} (ya estaba: «${similar[0].title}» · ${similar[0].author})`);
      continue;
    }
    await sql`
      WITH new_book AS (
        INSERT INTO books (title, author, type, isbn, synopsis, cover_url, page_count, published_date, publisher, language)
        VALUES (${book.title}, ${book.author}, ${book.type}, ${book.isbn}, ${book.synopsis}, ${book.coverUrl},
                ${book.pageCount}, ${book.publishedDate}, ${book.publisher}, ${book.language})
        RETURNING id
      ), linked AS (
        INSERT INTO book_genres (book_id, genre_id)
        SELECT nb.id, g.id FROM new_book nb JOIN genres g ON g.slug = ANY(${book.genres}::text[])
      )
      SELECT id FROM new_book
    `;
    tally.added++;
    console.log(`✓ ${label}`);
  }
  console.log(`\n✓ Hecho. Nuevos: ${tally.added} · Completados con ISBN: ${tally.completed} · Ya estaban: ${tally.already}` +
    ` · Repetidos en el Excel: ${repeated.length}` + (requireGenre ? ` · Sin género, para más adelante: ${withoutGenre.length}` : ''));
}

async function main() {
  const [command, file, ...rest] = process.argv.slice(2);
  const usage = 'Uso:\n  npx tsx db/import-books.ts buscar <libros.xlsx> [salida.xlsx] [--repetir-no-encontrados]\n  npx tsx db/import-books.ts importar <libros-revisado.xlsx> --rama dev [--solo-con-genero]\n  npx tsx db/import-books.ts portadas --rama dev';
  if (command === 'portadas') {
    const i = [file, ...rest].indexOf('--rama');
    return findCovers(i >= 0 ? [file, ...rest][i + 1] : undefined);
  }
  if (!file || (command !== 'buscar' && command !== 'importar')) fail(usage);
  if (command === 'buscar') {
    const retryNotFound = rest.includes('--repetir-no-encontrados');
    const named = rest.find((a) => !a.startsWith('--'));
    const output = named ?? (/-revisado\.xlsx$/i.test(file) ? file : file.replace(/\.xlsx$/i, '') + '-revisado.xlsx');
    return search(file, output, retryNotFound);
  }
  const i = rest.indexOf('--rama');
  return importBooks(file, i >= 0 ? rest[i + 1] : undefined, rest.includes('--solo-con-genero'));
}

main().catch((e) => fail(e?.message ?? String(e)));
