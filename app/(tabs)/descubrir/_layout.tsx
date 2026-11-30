import { Stack } from 'expo-router';
import { Colors, Typography } from '@/theme';

export default function DescubrirLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: Colors.nightBlue },
        headerTintColor: Colors.cream,
        headerTitleStyle: { fontWeight: Typography.fontWeightBold, color: Colors.gold },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Descubrir' }} />
    </Stack>
  );
}
