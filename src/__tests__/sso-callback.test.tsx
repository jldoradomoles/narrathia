import { useClerk } from '@clerk/expo';
import { renderRouter, waitFor } from 'expo-router/testing-library';

describe('SSO callback (web)', () => {
  it('never lets Clerk fall back to its hosted Account Portal for an extra step', async () => {
    const handleRedirectCallback = useClerk().handleRedirectCallback as jest.Mock;
    await renderRouter('./app', { initialUrl: '/sso-callback' });
    await waitFor(() => expect(handleRedirectCallback).toHaveBeenCalledTimes(1));

    const params = handleRedirectCallback.mock.calls[0][0] as Record<string, string>;
    for (const key of [
      'signInUrl',
      'signUpUrl',
      'firstFactorUrl',
      'secondFactorUrl',
      'resetPasswordUrl',
      'continueSignUpUrl',
      'verifyEmailAddressUrl',
      'verifyPhoneNumberUrl',
    ]) {
      expect([key, params[key]]).toEqual([key, expect.stringMatching(/^\/sign-(in|up)$/)]);
    }
    expect(params.signInForceRedirectUrl).toBe('/(tabs)/inicio');
    expect(params.signUpForceRedirectUrl).toBe('/(auth)/onboarding');
  });
});
