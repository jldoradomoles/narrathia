import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Colors, Fonts } from '@/theme';
import { Icon, type IconName } from './Icon';

export const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'inicio', label: 'Inicio', icon: 'home' },
  { name: 'biblioteca', label: 'Mi biblioteca', icon: 'book' },
  { name: 'retos', label: 'Retos', icon: 'star' },
  { name: 'comunidad', label: 'Comunidad', icon: 'users' },
  { name: 'perfil', label: 'Perfil', icon: 'user' },
];

export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: insets.bottom, height: 76 + insets.bottom }]}>
      {state.routes.map((route, index) => {
        const tab = TABS.find((t) => t.name === route.name);
        if (!tab) return null;
        const active = state.index === index;
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!active && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: active }}
            onPress={onPress}
            style={[styles.item, active && styles.itemActive]}
          >
            {active ? (
              <View style={styles.pill}>
                <Icon name={tab.icon} size={17} color={Colors.white} strokeWidth={1.7} filled={tab.icon === 'home'} />
                <Text numberOfLines={1} style={styles.pillText}>
                  {tab.label}
                </Text>
              </View>
            ) : (
              <>
                <Icon name={tab.icon} size={19} color={Colors.textMuted} strokeWidth={1.7} />
                <Text numberOfLines={2} style={styles.label}>
                  {tab.label}
                </Text>
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: 'rgba(139,24,56,0.07)',
  },
  item: { flex: 1, height: 76, alignItems: 'center', justifyContent: 'center', gap: 3 },
  itemActive: { flex: 2 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 8,
    maxWidth: '100%',
  },
  pillText: { fontFamily: Fonts.sansSemiBold, fontSize: 11, color: Colors.white, flexShrink: 1 },
  label: { fontFamily: Fonts.sans, fontSize: 10, lineHeight: 12, color: Colors.textMuted, textAlign: 'center' },
});
