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
])('%s writes its title in the title font', async (path, title) => {
  await renderRouter('./app', { initialUrl: path });
  expect(Fonts.title).toBe('Almendra_700Bold');
  const header = screen.getByRole('header', { name: title });
  expect(StyleSheet.flatten(header.props.style).fontFamily).toBe(Fonts.title);
});

it.each([
  ['/comunidad', '«Comparte, comenta, pregunta y recomienda lo que quieras sobre tus lecturas.»'],
  [
    '/comunidad?seccion=clubs',
    '«Únete a lectores con tus mismos gustos literarios, comparte tus lecturas e intercambia opiniones.»',
  ],
  ['/retos', '«Elige un reto y disfruta leyendo.»'],
  ['/retos?seccion=ranking', '«Cada lectura tiene su recompensa. ¡Consigue Narras y conquista el ranking!»'],
  [
    '/inicio/descubrir',
    '«Incorpóralo a Narrathia escaneando su código de barras o introduciendo sus datos manualmente. Después, crea su ficha y regístralo como una nueva lectura.»',
  ],
])('%s presents its subtitle between angle quotes, in italics', async (path, subtitle) => {
  await renderRouter('./app', { initialUrl: path });
  expect(fontOf(subtitle)).toBe(Fonts.sansItalic);
});
