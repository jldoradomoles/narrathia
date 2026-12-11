import { renderRouter, screen, waitFor } from 'expo-router/testing-library';

jest.setTimeout(15000);

const setSignedIn = (signedIn: boolean) =>
  (jest.requireMock('@clerk/expo') as { __setSignedIn: (s: boolean) => void }).__setSignedIn(signedIn);

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

// A user who just signed in with Google for the first time: no profile in the API yet.
function mockNoProfile() {
  global.fetch = jest.fn(() =>
    Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) }),
  ) as unknown as typeof fetch;
}

describe.each(['/sign-in', '/sign-up'])('%s', (path) => {
  it('sends someone who is already signed in, without a profile, to onboarding', async () => {
    mockNoProfile();
    await renderRouter('./app', { initialUrl: path });
    await waitFor(() => expect(screen).toHavePathname('/onboarding'));
  });

  it('stays put for someone who is signed out', async () => {
    setSignedIn(false);
    await renderRouter('./app', { initialUrl: path });
    expect(screen).toHavePathname(path);
    expect(screen.getByText('Continuar con Google')).toBeTruthy();
  });
});
