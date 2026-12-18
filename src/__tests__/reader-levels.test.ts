import { readFileSync } from 'fs';
import { join } from 'path';

// The app does not know the reader's gender, so level names must suit everyone.
const LEVELS = [
  ['aprendiz', 'Aprendiz', 0],
  ['raton-de-biblioteca', 'Ratón de biblioteca', 5],
  ['mente-curiosa', 'Mente curiosa', 15],
  ['alma-aventurera', 'Alma aventurera', 30],
  ['trotamundos', 'Trotamundos', 50],
  ['cuentacuentos', 'Cuentacuentos', 75],
  ['guia', 'Guía', 100],
  ['prodigio', 'Prodigio', 150],
  ['leyenda', 'Leyenda', 200],
] as const;

const root = join(__dirname, '..', '..');
const read = (...path: string[]) => readFileSync(join(root, ...path), 'utf8');

describe('reader levels', () => {
  it('have gender-neutral names in the schema', () => {
    const insert = read('db', 'schema.sql').split('INSERT INTO reader_levels')[1].split(';')[0];
    const rows = [...insert.matchAll(/\('([^']+)',\s*'([^']+)',\s*(\d+),/g)].map((m) => [m[1], m[2], Number(m[3])]);
    expect(rows).toEqual(LEVELS);
  });

  it('are renamed in migration 009, keeping each level by its book count', () => {
    const migration = read('db', 'migrations', '009-neutral-reader-levels.sql');
    for (const [slug, name, minBooks] of LEVELS) {
      expect(migration).toMatch(
        new RegExp(`SET slug = '${slug}', name = '${name}'\\s+WHERE min_books = ${minBooks};`),
      );
    }
  });
});
