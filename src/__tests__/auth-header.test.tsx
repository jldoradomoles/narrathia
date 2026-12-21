import { StyleSheet } from 'react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Fonts } from '@/theme';

jest.setTimeout(15000);

const setSignedIn = (signedIn: boolean) =>
  (jest.requireMock('@clerk/expo') as { __setSignedIn: (s: boolean) => void }).__setSignedIn(signedIn);

it.each(['/sign-in', '/sign-up'])('%s shows the app logo and the quoted slogan in italics', async (path) => {
  setSignedIn(false);
  await renderRouter('./app', { initialUrl: path });

  expect(screen.getByLabelText('Narrathia')).toBeTruthy();
  expect(screen.queryByText('Narrathia')).toBeNull();

  const slogan = screen.getByText('Cada historia abre un mundo');
  expect(StyleSheet.flatten(slogan.props.style).fontFamily).toBe(Fonts.sansItalic);
  expect(screen.getByTestId('slogan-open-quote')).toBeTruthy();
  expect(screen.getByTestId('slogan-close-quote')).toBeTruthy();
});
