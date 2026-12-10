import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useClerk } from '@clerk/expo';
import { Colors } from '@/theme';

export default function SSOCallbackScreen() {
  const clerk = useClerk();

  useEffect(() => {
    clerk.handleRedirectCallback({
      signInForceRedirectUrl: '/(tabs)/inicio',
      signUpForceRedirectUrl: '/(auth)/onboarding',
    });
  }, []);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background }}>
      <ActivityIndicator color={Colors.primary} size="large" />
    </View>
  );
}
