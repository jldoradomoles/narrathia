// Copies the catalogue books (and their genres) from the Neon branch dev to main.
//
//   npx tsx db/copy-books.ts            → only says what it would copy; changes nothing
//   npx tsx db/copy-books.ts --copiar   → copies, in a single transaction
//
// It reads dev from DATABASE_URL (.env.local, with NEON_BRANCH="dev") and writes to MAIN_DATABASE_URL
// (.env.local: the connection string of main). The ids stay the same, so it can run again: the books main
// already has are skipped. The seed test books stay out (planCopy), and the ratings start empty in main
// (the ones in dev come from test reviews). Nothing but books and book_genres changes.
import { neon } from '@neondatabase/serverless';
import * as dotenv from 'dotenv';
import { planCopy, type SourceBook, type TargetBook } from './copy-books-lib';

dotenv.config({ path: '.env.local', quiet: true });

function fail(message: string): never {
  console.error(`❌ ${message}`);
  process.exit(1);
}

const host = (url: string) => {
  try { return new URL(url).host; } catch { return '(cadena no válida)'; }
};

async function main() {
  const write = process.argv.includes('--copiar');
  const { DATABASE_URL, MAIN_DATABASE_URL, NEON_BRANCH } = process.env;
  if (NEON_BRANCH !== 'dev' || !DATABASE_URL) {
    fail(`.env.local debe apuntar a dev (NEON_BRANCH="dev" y su DATABASE_URL); ahora NEON_BRANCH es «${NEON_BRANCH ?? '(sin definir)'}».`);
  }
  if (!MAIN_DATABASE_URL) fail('Falta MAIN_DATABASE_URL en .env.local: la cadena de conexión de la rama main.');
  // The endpoint of a Neon branch, the same with or without the pooler ("ep-xxx" or "ep-xxx-pooler").
  const endpoint = (url: string) => host(url).split('.')[0].replace(/-pooler$/, '');
  if (endpoint(MAIN_DATABASE_URL) === endpoint(DATABASE_URL)) fail('MAIN_DATABASE_URL apunta a la misma base de datos que DATABASE_URL (dev).');

  const dev = neon(DATABASE_URL);
  const prod = neon(MAIN_DATABASE_URL);
  console.log(`Origen (dev):   ${host(DATABASE_URL)}`);
  console.log(`Destino (main): ${host(MAIN_DATABASE_URL)}\n`);

  const source = (await dev`
    SELECT b.id, b.title, b.author, b.type::text AS type, b.isbn, b.synopsis, b.cover_url, b.page_count,
           b.published_date::text AS published_date, b.publisher, b.language, b.created_at::text AS created_at,
           COALESCE((SELECT array_agg(g.slug ORDER BY g.slug) FROM book_genres bg JOIN genres g ON g.id = bg.genre_id
                     WHERE bg.book_id = b.id), '{}') AS genres
    FROM books b ORDER BY b.created_at, b.title
  `) as SourceBook[];
  const target = (await prod`SELECT id, title, author, isbn FROM books`) as TargetBook[];
  const targetGenres = ((await prod`SELECT slug FROM genres`) as { slug: string }[]).map((g) => g.slug);

  const plan = planCopy(source, target, targetGenres);
  for (const s of plan.seedSkipped) console.log(`· ${s} (libro de prueba del seed: no se copia)`);
  console.log(`\nEn dev: ${source.length} libros · En main ahora: ${target.length}`);
  console.log(`Para copiar: ${plan.books.length} libros (${plan.books.filter((b) => b.isbn).length} con ISBN, ` +
    `${plan.books.filter((b) => b.cover_url).length} con portada) y ${plan.links.length} géneros` +
    ` · Ya estaban en main: ${plan.already} · Libros de prueba fuera: ${plan.seedSkipped.length}`);

  if (plan.problems.length) {
    console.error('\n❌ No se copia nada. Resuelve esto antes:\n');
    for (const p of plan.problems) console.error(`   ${p}`);
    process.exit(1);
  }
  if (!plan.books.length) return console.log('\n✓ main ya tiene todos los libros. Nada que copiar.');
  if (!write) return console.log('\nNo he cambiado nada. Para copiar, vuelve a lanzarlo con --copiar.');

  await prod.transaction([
    prod`
      INSERT INTO books (id, title, author, type, isbn, synopsis, cover_url, page_count, published_date, publisher, language, created_at)
      SELECT id, title, author, type::book_type, isbn, synopsis, cover_url, page_count, published_date, publisher, language, created_at
      FROM jsonb_to_recordset(${JSON.stringify(plan.books)}::jsonb) AS x(
        id uuid, title text, author text, type text, isbn text, synopsis text, cover_url text, page_count integer,
        published_date date, publisher text, language text, created_at timestamptz)
    `,
    prod`
      INSERT INTO book_genres (book_id, genre_id)
      SELECT x.book_id, g.id FROM jsonb_to_recordset(${JSON.stringify(plan.links)}::jsonb) AS x(book_id uuid, slug text)
      JOIN genres g ON g.slug = x.slug
    `,
  ]);

  const [after] = await prod`
    SELECT count(*)::int AS books, count(isbn)::int AS with_isbn, count(cover_url)::int AS with_cover,
           (SELECT count(*)::int FROM books b WHERE NOT EXISTS (SELECT 1 FROM book_genres bg WHERE bg.book_id = b.id)) AS without_genre
    FROM books
  `;
  console.log(`\n✓ Copiados ${plan.books.length} libros. main tiene ahora ${after.books} libros, ${after.with_isbn} con ISBN, ` +
    `${after.with_cover} con portada y ${after.without_genre} sin género.`);
}

main().catch((e: Error) => fail(e.message));
