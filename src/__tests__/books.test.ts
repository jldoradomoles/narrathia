import { bookQuery, coverColors, ratingOf } from '@/api/books';

describe('coverColors', () => {
  it('always gives the same gradient to the same book', () => {
    expect(coverColors('abc')).toEqual(coverColors('abc'));
  });

  it('gives different books different gradients', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const distinct = new Set(ids.map((id) => coverColors(id).join()));
    expect(distinct.size).toBeGreaterThan(1);
  });
});

describe('ratingOf', () => {
  it('reads the NUMERIC string the API sends', () => {
    expect(ratingOf('4.50')).toBe(4.5);
  });

  it('treats a missing rating as none', () => {
    expect(ratingOf(null)).toBeNull();
  });
});

describe('bookQuery', () => {
  it('leaves out empty filters and encodes the search', () => {
    expect(bookQuery({ q: 'zafón', genre: undefined, sort: 'rating', limit: 10 })).toBe(
      '/api/books?q=zaf%C3%B3n&sort=rating&limit=10',
    );
  });
});
