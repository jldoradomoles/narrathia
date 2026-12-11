import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useClerk } from '@clerk/expo';
import { Colors } from '@/theme';

// Every extra step Clerk may ask for after Google (verify the email, finish the
// sign-up, MFA…) defaults to Clerk's hosted Account Portal (accounts.dev), whose
// own flow ends on its "default-redirect" page instead of the app. Keep them all
// in the app: someone already signed in is sent on into it by <SignedOutOnly>.
const IN_APP_URLS = {
  signInUrl: '/sign-in',
  signUpUrl: '/sign-up',
  firstFactorUrl: '/sign-in',
  secondFactorUrl: '/sign-in',
  resetPasswordUrl: '/sign-in',
  continueSignUpUrl: '/sign-up',
  verifyEmailAddressUrl: '/sign-up',
  verifyPhoneNumberUrl: '/sign-up',
};

export default function SSOCallbackScreen() {
  const clerk = useClerk();

  useEffect(() => {
    clerk
      .handleRedirectCallback({
        ...IN_APP_URLS,
        signInForceRedirectUrl: '/(tabs)/inicio',
        signUpForceRedirectUrl: '/(auth)/onboarding',
      })
      .finally(() => {
        if (__DEV__) {
          const { signIn, signUp } = clerk.client ?? {};
          console.warn('[sso-callback]', {
            signIn: signIn?.status,
            signUp: signUp?.status,
            missingFields: signUp?.missingFields,
          });
        }
      });
  }, []);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background }}>
      <ActivityIndicator color={Colors.primary} size="large" />
    </View>
  );
}
