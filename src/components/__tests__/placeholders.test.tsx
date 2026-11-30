import React from 'react';
import { render } from '@testing-library/react-native';
import BibliotecaScreen from '../../../app/(tabs)/biblioteca/index';
import DiarioScreen from '../../../app/(tabs)/diario/index';
import DescubrirScreen from '../../../app/(tabs)/descubrir/index';
import ComunidadScreen from '../../../app/(tabs)/comunidad/index';
import PerfilScreen from '../../../app/(tabs)/perfil/index';

describe('Tab placeholder screens', () => {
  it('renders Biblioteca screen', async () => {
    const { getByText } = await render(<BibliotecaScreen />);
    expect(getByText('Biblioteca')).toBeTruthy();
  });

  it('renders Diario screen', async () => {
    const { getByText } = await render(<DiarioScreen />);
    expect(getByText('Diario')).toBeTruthy();
  });

  it('renders Descubrir screen', async () => {
    const { getByText } = await render(<DescubrirScreen />);
    expect(getByText('Descubrir')).toBeTruthy();
  });

  it('renders Comunidad screen', async () => {
    const { getByText } = await render(<ComunidadScreen />);
    expect(getByText('Comunidad')).toBeTruthy();
  });

  it('renders Perfil screen', async () => {
    const { getByText } = await render(<PerfilScreen />);
    expect(getByText('Perfil')).toBeTruthy();
  });
});
