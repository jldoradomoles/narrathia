import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Colors, Fonts, Radius, Shadows } from '@/theme';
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
    <View style={[styles.wrap, { paddingBottom: insets.bottom + 6 }]}>
      <View accessibilityRole="tablist" style={styles.bar}>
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
              style={styles.item}
            >
              <View style={[styles.content, active && styles.contentActive]}>
                <Icon
                  name={tab.icon}
                  size={22}
                  color={active ? Colors.white : Colors.text}
                  strokeWidth={active ? 2 : 1.7}
                />
                <Text numberOfLines={2} style={[styles.label, active && styles.labelActive]}>
                  {tab.label}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Floating white bar, shaped after references/views/new-home.png, with dark outline icons. The active tab sits
// on a wine pill, with its icon and label in white.
const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 8, paddingTop: 6, backgroundColor: Colors.background },
  bar: {
    height: 68,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    backgroundColor: Colors.white,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
  },
  item: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },
  content: { alignItems: 'center', justifyContent: 'center', gap: 3, maxWidth: '100%' },
  contentActive: {
    alignSelf: 'stretch',
    height: 56,
    marginHorizontal: 2,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    boxShadow: Shadows.raised,
  },
  label: { fontFamily: Fonts.sansMedium, fontSize: 10.5, lineHeight: 13, color: Colors.textBody, textAlign: 'center' },
  labelActive: { fontFamily: Fonts.sansSemiBold, color: Colors.white },
});
