import { readFileSync } from 'fs';
import { resolve } from 'path';
import { planCopy, SEED_BOOKS, type SourceBook } from '../../db/copy-books-lib';

const book = (over: Partial<SourceBook> = {}): SourceBook => ({
  id: 'b1',
  title: 'Amapolas en octubre',
  author: 'Laura Riñón Sirera',
  type: 'book',
  isbn: '9788400000001',
  synopsis: 'Una librería en Madrid.',
  cover_url: 'https://books.google.com/x',
  page_count: 300,
  published_date: '2016-01-01',
  publisher: 'Destino',
  language: 'es',
  created_at: '2026-12-16T17:00:00.000Z',
  genres: ['romantica'],
  ...over,
});

const genres = ['romantica', 'fantasia', 'clasicos'];

describe('planCopy', () => {
  it('copies every book with its genres, without the ratings of dev', () => {
    const plan = planCopy([book()], [], genres);
    expect(plan.books).toEqual([expect.objectContaining({ id: 'b1', title: 'Amapolas en octubre', cover_url: 'https://books.google.com/x' })]);
    expect(plan.books[0]).not.toHaveProperty('avg_rating');
    expect(plan.links).toEqual([{ book_id: 'b1', slug: 'romantica' }]);
    expect(plan.problems).toEqual([]);
  });

  it('leaves out the seed test books, unless the import gave them an ISBN', () => {
    const seedOnly = book({ id: 's1', title: 'Maus', author: 'Art Spiegelman', isbn: null });
    const seedImported = book({ id: 's2', title: 'El alquimista', author: 'Paulo Coelho' });
    const plan = planCopy([seedOnly, seedImported], [], genres);
    expect(plan.books.map((b) => b.id)).toEqual(['s2']);
    expect(plan.seedSkipped).toEqual(['Maus · Art Spiegelman']);
  });

  it('skips the books main already has (same id), so it can run again', () => {
    const plan = planCopy([book()], [{ id: 'b1', title: 'Amapolas en octubre', author: 'Laura Riñón Sirera', isbn: '9788400000001' }], genres);
    expect(plan.books).toEqual([]);
    expect(plan.links).toEqual([]);
    expect(plan.already).toBe(1);
    expect(plan.problems).toEqual([]);
  });

  it('refuses when main has another book with the same ISBN', () => {
    const plan = planCopy([book()], [{ id: 'other', title: 'Otro', author: 'Otra', isbn: '9788400000001' }], genres);
    expect(plan.problems).toEqual([expect.stringContaining('ISBN 9788400000001')]);
  });

  it('refuses when main has the same book under another id', () => {
    const plan = planCopy([book({ isbn: null })], [{ id: 'other', title: 'amapolas en octubre', author: 'Riñón Sirera, Laura', isbn: null }], genres);
    expect(plan.problems).toEqual([expect.stringContaining('Amapolas en octubre')]);
  });

  it('refuses when a genre does not exist in main', () => {
    const plan = planCopy([book({ genres: ['romantica', 'inventado'] })], [], genres);
    expect(plan.problems).toEqual([expect.stringContaining('inventado')]);
  });

  it('refuses a book without genres', () => {
    const plan = planCopy([book({ genres: [] })], [], genres);
    expect(plan.problems).toEqual([expect.stringContaining('sin género')]);
  });
});

describe('SEED_BOOKS', () => {
  it('are the books db/seed.ts inserts', () => {
    const seed = readFileSync(resolve(__dirname, '../../db/seed.ts'), 'utf-8');
    const block = seed.slice(seed.indexOf('INSERT INTO books'), seed.indexOf('RETURNING id', seed.indexOf('INSERT INTO books')));
    const inserted = [...block.matchAll(/\(\s*'([^']+)',\s*'([^']+)'/g)].map((m) => `${m[1]} · ${m[2]}`);
    expect(SEED_BOOKS.map((b) => `${b.title} · ${b.author}`).sort()).toEqual(inserted.sort());
  });
});
