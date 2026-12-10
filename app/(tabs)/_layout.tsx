import { useAuth } from '@clerk/expo';
import { Redirect, router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useOnboardingRedirect } from '@/api/client';
import { TabBar, TABS } from '@/components/TabBar';
import { Colors } from '@/theme';

export default function TabLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  useOnboardingRedirect(isLoaded && !!isSignedIn, () => router.replace('/(auth)/onboarding' as never));

  if (!isLoaded) return null;
  if (!isSignedIn) return <Redirect href={'/(auth)/sign-in' as never} />;

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: Colors.background } }}
      tabBar={(props) => <TabBar {...props} />}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.label }} />
      ))}
    </Tabs>
  );
}
