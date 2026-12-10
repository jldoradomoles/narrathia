import { GENRE_ART, genreArt } from '@/lib/genreArt';
import { Colors } from '@/theme';

describe('genreArt', () => {
  it('has an illustration for the eight genres from the design', () => {
    expect(Object.keys(GENRE_ART).sort()).toEqual(
      ['ciencia-ficcion', 'clasicos', 'fantasia', 'misterio', 'naturaleza', 'novela-historica', 'romantica', 'viajes'],
    );
  });

  it('keeps the illustration and background of an illustrated genre', () => {
    expect(genreArt('fantasia')).toEqual({ icon: GENRE_ART.fantasia.icon, bg: '#F5F0FF' });
    expect(genreArt('novela-historica').bg).toBe('#FBEFD2');
  });

  it('gives other genres no illustration and a neutral background', () => {
    expect(genreArt('terror')).toEqual({ icon: null, bg: Colors.chip });
  });
});
