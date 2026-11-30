import { Tabs } from 'expo-router';
import React from 'react';
import { Colors } from '@/theme';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.gold,
        tabBarInactiveTintColor: Colors.textSecondary,
        tabBarStyle: {
          backgroundColor: Colors.nightBlue,
          borderTopColor: Colors.burgundy,
        },
        headerStyle: {
          backgroundColor: Colors.nightBlue,
        },
        headerTintColor: Colors.cream,
        headerTitleStyle: {
          fontWeight: '700',
          color: Colors.gold,
        },
      }}
    >
      <Tabs.Screen name="biblioteca" options={{ title: 'Biblioteca' }} />
      <Tabs.Screen name="diario" options={{ title: 'Diario' }} />
      <Tabs.Screen name="descubrir" options={{ title: 'Descubrir' }} />
      <Tabs.Screen name="comunidad" options={{ title: 'Comunidad' }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
    </Tabs>
  );
}
