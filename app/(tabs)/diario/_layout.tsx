import { Stack } from 'expo-router';
import { Colors, Typography } from '@/theme';

export default function DiarioLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: Colors.nightBlue },
        headerTintColor: Colors.cream,
        headerTitleStyle: { fontWeight: Typography.fontWeightBold, color: Colors.gold },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Diario' }} />
    </Stack>
  );
}
