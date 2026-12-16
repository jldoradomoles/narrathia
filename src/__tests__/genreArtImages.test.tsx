import { render, screen } from '@testing-library/react-native';
import { GENRE_IMAGES, GenreArt } from '@/components/art/GenreArt';

describe('GenreArt', () => {
  it('has a category icon for every genre of the catalogue', () => {
    expect(Object.keys(GENRE_IMAGES).sort()).toEqual([
      'autobiografia', 'aventuras', 'biografia', 'ciencia', 'ciencia-ficcion', 'clasicos', 'comic', 'contemporanea',
      'cuento', 'desarrollo-personal', 'distopia', 'drama', 'ensayo', 'fantasia', 'filosofia', 'gastronomia',
      'historia', 'humor', 'infantil', 'juvenil', 'manga', 'manhwa', 'misterio', 'naturaleza', 'novela-grafica',
      'novela-historica', 'novela-negra', 'poesia', 'psicologia', 'realismo-magico', 'romantica', 'teatro', 'terror',
      'thriller', 'viajes',
    ]);
  });

  it('draws a genre with its whole category icon, square and as wide as its card', async () => {
    await render(<GenreArt genre="aventuras" />);
    const image = screen.getByTestId('genre-art-aventuras');
    expect(image).toHaveStyle({ width: '100%', aspectRatio: 1 });
    expect(image.props.contentFit).toBe('contain');
  });

  it('draws a genre without icon as a square book', async () => {
    await render(<GenreArt genre="desconocido" />);
    expect(screen.queryByTestId('genre-art-desconocido')).toBeNull();
    expect(screen.getByTestId('genre-art-fallback')).toHaveStyle({ width: '100%', aspectRatio: 1 });
  });
});
