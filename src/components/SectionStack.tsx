import { Stack } from 'expo-router';
import { Colors } from '@/theme';

export function SectionStack() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }} />;
}
