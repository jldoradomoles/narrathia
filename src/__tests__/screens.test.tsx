import { renderRouter, screen } from 'expo-router/testing-library';

jest.setTimeout(15000);

async function open(path: string) {
  await renderRouter('./app', { initialUrl: path });
}

describe('Screens', () => {
  it('Inicio shows the six areas and Descubrir', async () => {
    await open('/inicio');
    for (const label of [
      'Retos de lectura',
      'Mis logros',
      'Club de lectura',
      'Comunidad lectora',
      'Diario lector',
      'Descubrir',
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('Mi biblioteca shows filters and the seven genres', async () => {
    await open('/biblioteca');
    for (const label of ['Géneros', 'Mis libros', 'En lectura', 'Leídos']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    for (const genre of [
      'Aventuras',
      'Novela histórica',
      'Misterio y suspense',
      'Ciencia ficción',
      'Novela realista',
      'Romántica',
      'Poesía',
    ]) {
      expect(screen.getByText(genre)).toBeTruthy();
    }
  });

  it('book detail shows rating, progress and actions', async () => {
    await open('/biblioteca/la-sombra-del-viento');
    expect(screen.getByText('Detalle del libro')).toBeTruthy();
    expect(screen.getByText('Carlos Ruiz Zafón')).toBeTruthy();
    expect(screen.getByText('4.0 · 1248 reseñas')).toBeTruthy();
    expect(screen.getByText('62%')).toBeTruthy();
    expect(screen.getByText('Página 335 de 544')).toBeTruthy();
    expect(screen.getByText('Continuar leyendo')).toBeTruthy();
  });

  it('book detail handles an unknown book', async () => {
    await open('/biblioteca/no-existe');
    expect(screen.getByText('No encontramos este libro')).toBeTruthy();
  });

  it('Mi diario shows monthly stats and recent entries', async () => {
    await open('/inicio/diario');
    expect(screen.getByText('Noviembre 2026')).toBeTruthy();
    expect(screen.getByText('842')).toBeTruthy();
    expect(screen.getByText('Entradas recientes')).toBeTruthy();
    expect(screen.getByText('Cien años de soledad')).toBeTruthy();
    expect(screen.getByText('Ficciones')).toBeTruthy();
  });

  it('Descubrir shows search, featured books and comics', async () => {
    await open('/inicio/descubrir');
    expect(screen.getByPlaceholderText('¿Qué quieres leer hoy?')).toBeTruthy();
    expect(screen.getByText('Destacados esta semana')).toBeTruthy();
    expect(screen.getByText('El alquimista')).toBeTruthy();
    expect(screen.getByText('Novedades en cómics')).toBeTruthy();
    expect(screen.getByText('Maus')).toBeTruthy();
  });

  it('Mi perfil shows identity, level, stats and favourites', async () => {
    await open('/perfil');
    expect(screen.getByText('Lourdes')).toBeTruthy();
    expect(screen.getByText('@LourdesLectora')).toBeTruthy();
    expect(screen.getByText('Exploradora')).toBeTruthy();
    expect(screen.getByText('42')).toBeTruthy();
    expect(screen.getByText('Mis gustos literarios')).toBeTruthy();
    expect(screen.getByText('El principito')).toBeTruthy();
  });

  it.each([
    ['/retos', 'Retos de lectura'],
    ['/comunidad', 'Comunidad lectora'],
  ])('%s shows a coming-soon screen', async (path, title) => {
    await open(path);
    expect(screen.getByText(title)).toBeTruthy();
    expect(screen.getByText('Muy pronto')).toBeTruthy();
  });
});
