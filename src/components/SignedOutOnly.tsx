import type { ReactNode } from 'react';
import { useAuth } from '@clerk/expo';
import { Redirect } from 'expo-router';

/**
 * For screens that only make sense without a session (sign-in, sign-up).
 * Someone who is already signed in (for example, back from Google on the web,
 * where Clerk may land on these routes) goes into the app; the tabs layout then
 * sends them to onboarding if they still have no profile.
 */
export function SignedOutOnly({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return null;
  if (isSignedIn) return <Redirect href={'/inicio' as never} />;
  return <>{children}</>;
}
