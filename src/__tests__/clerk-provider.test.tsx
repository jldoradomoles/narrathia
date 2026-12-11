import { render } from '@testing-library/react-native';
import RootLayout from '../../app/_layout';

const mockClerkProvider = jest.fn(({ children }: { children: React.ReactNode }) => children);

jest.mock('@clerk/expo', () => ({
  ClerkProvider: (props: { children: React.ReactNode }) => mockClerkProvider(props),
  ClerkLoaded: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }));
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), Stack: () => null }));

describe('RootLayout ClerkProvider', () => {
  it('keeps Clerk redirects inside the app instead of the hosted Account Portal', async () => {
    await render(<RootLayout />);

    expect(mockClerkProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        signInUrl: '/sign-in',
        signUpUrl: '/sign-up',
        afterSignOutUrl: '/sign-in',
      }),
    );
  });
});
