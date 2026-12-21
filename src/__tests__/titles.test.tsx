import { StyleSheet } from 'react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Fonts } from '@/theme';

jest.setTimeout(15000);

const realFetch = global.fetch;
beforeEach(() => {
  // The titles do not depend on the data, so the API never answers.
  global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch;
});
afterEach(() => {
  global.fetch = realFetch;
});

const fontOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).fontFamily;

it.each([
  ['/comunidad', 'El Foro de Narrathia'],
  ['/comunidad?seccion=clubs', 'Clubes de lectura'],
  ['/retos', 'Retos Narrathia'],
  ['/retos?seccion=ranking', 'Ranking Narrathia'],
  ['/biblioteca', 'Mi biblioteca'],
  ['/inicio/descubrir', 'Buscar y registrar'],
  ['/inicio/diario', 'Mi diario lector'],
  ['/inicio/glosario', 'Glosario de Narrathia'],
])('%s writes its title in the font that matches the logo', async (path, title) => {
  await renderRouter('./app', { initialUrl: path });
  expect(Fonts.title).toBe('BerkshireSwash_400Regular');
  const header = screen.getByRole('header', { name: title });
  expect(StyleSheet.flatten(header.props.style).fontFamily).toBe(Fonts.title);
});

it('presents the clubs with a subtitle in italics', async () => {
  await renderRouter('./app', { initialUrl: '/comunidad?seccion=clubs' });
  expect(
    fontOf('Únete a lectores con tus mismos gustos literarios, comparte tus lecturas e intercambia opiniones.'),
  ).toBe(Fonts.sansItalic);
});
