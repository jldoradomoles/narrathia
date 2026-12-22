import { useCallback, type ReactNode } from 'react';
import { BackHandler, Image, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { useGoBack } from '@/lib/navigation';
import { Colors, Fonts, Radius, Shadows } from '@/theme';
import { Icon, type IconName } from './Icon';

export function CircleButton({
  icon,
  label,
  onPress,
  size = 36,
  variant = 'light',
  borderColor,
  iconColor = variant === 'primary' ? Colors.white : Colors.primary,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  size?: number;
  variant?: 'light' | 'primary' | 'translucent';
  /** Draws a ring of this colour around the button; none by default. */
  borderColor?: string;
  iconColor?: string;
}) {
  const background =
    variant === 'primary' ? Colors.primary : variant === 'translucent' ? 'rgba(255,255,255,0.65)' : Colors.card;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: background,
          boxShadow: variant === 'primary' ? Shadows.raised : Shadows.card,
          opacity: pressed ? 0.8 : 1,
        },
        borderColor ? { borderWidth: 1.5, borderColor } : null,
      ]}
    >
      <Icon
        name={icon}
        size={Math.round(size / 2)}
        color={iconColor}
        strokeWidth={2}
      />
    </Pressable>
  );
}

/**
 * «Volver». `onBack` replaces the usual back, for a screen with a step of its own that is not a route (like a
 * genre opened in Mi biblioteca): it closes that step instead of leaving the screen.
 */
export function BackButton({ variant, onBack }: { variant?: 'light' | 'translucent'; onBack?: () => void }) {
  const goBack = useGoBack();
  const { fromTab } = useLocalSearchParams<{ fromTab?: string }>();
  const press = onBack ?? goBack;
  // Android's back button must do the same as this one when it does not just go back in the stack.
  const custom = !!onBack || !!fromTab;
  useFocusEffect(
    useCallback(() => {
      if (!custom) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        press();
        return true;
      });
      return () => sub.remove();
    }, [custom, press]),
  );
  return <CircleButton icon="chevronLeft" label="Volver" variant={variant} onPress={press} />;
}

export function ScreenHeader({
  title,
  icon,
  iconColor = Colors.primary,
  back = true,
  right,
  centered = false,
  onBack,
}: {
  title: string;
  icon?: IconName;
  iconColor?: string;
  back?: boolean;
  right?: ReactNode;
  centered?: boolean;
  /** What «Volver» does instead of going back (see BackButton). */
  onBack?: () => void;
}) {
  return (
    <View style={[styles.header, centered && styles.headerCentered]}>
      {back ? <BackButton onBack={onBack} /> : null}
      {icon ? <Icon name={icon} size={22} color={iconColor} strokeWidth={1.7} /> : null}
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={[styles.headerTitle, centered ? styles.headerTitleCentered : styles.headerTitleFlex]}
      >
        {title}
      </Text>
      {right ?? (centered ? <View style={styles.headerSpacer} /> : null)}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Chip({
  label,
  active,
  onPress,
  tone = 'outline',
  small = false,
  disabled = false,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  tone?: 'outline' | 'soft';
  small?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active, disabled }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={small ? 4 : undefined}
      style={[
        styles.chip,
        disabled && styles.chipDisabled,
        active
          ? styles.chipActive
          : tone === 'soft'
            ? { backgroundColor: Colors.chip, borderColor: Colors.chipBorderStrong }
            : { backgroundColor: Colors.card, borderColor: Colors.chipBorder },
        small && styles.chipSmall,
      ]}
    >
      <Text
        style={[
          styles.chipText,
          active
            ? { color: Colors.white, fontFamily: Fonts.sansSemiBold }
            : { color: tone === 'soft' ? Colors.primary : Colors.textSecondary },
          small && styles.chipTextSmall,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Tag({ label, small }: { label: string; small?: boolean }) {
  return (
    <View style={[styles.tag, small && styles.tagSmall]}>
      <Text style={[styles.tagText, small && styles.tagTextSmall]}>{label}</Text>
    </View>
  );
}

export function QuoteMark({ close, size = 17 }: { close?: boolean; size?: number }) {
  return (
    <Svg
      width={size}
      height={(size * 18) / 22}
      viewBox="0 0 22 18"
      style={close ? { transform: [{ rotate: '180deg' }] } : undefined}
    >
      <Path
        d="M9.5 1.2C5 2.5 1 6.5 0.6 13A4.6 4.6 0 1 0 5.2 8.4C5.4 5.6 7.2 3 9.9 2.1ZM21.5 1.2C17 2.5 13 6.5 12.6 13A4.6 4.6 0 1 0 17.2 8.4C17.4 5.6 19.2 3 21.9 2.1Z"
        fill={Colors.gold}
      />
    </Svg>
  );
}

export function Stars({ value, size = 13, gap = 3 }: { value: number; size?: number; gap?: number }) {
  return (
    <View
      accessible
      accessibilityLabel={`${value} de 5 estrellas`}
      style={{ flexDirection: 'row', gap }}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={size} color={Colors.gold} strokeWidth={1.5} filled={i <= Math.round(value)} />
      ))}
    </View>
  );
}

/** The ribbon that titles a card section (Ficha del libro, Registro de lectura). */
export function SectionBanner({ icon, title }: { icon: IconName; title: string }) {
  return (
    <View style={styles.banner}>
      <Icon name={icon} size={15} color={Colors.white} />
      <Text style={styles.bannerText}>{title}</Text>
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Cover({
  colors,
  width,
  height,
  radius = 8,
  icon = 'book',
  iconSize = 22,
  uri,
}: {
  colors: readonly [string, string, ...string[]];
  width?: number;
  height: number;
  radius?: number;
  icon?: IconName;
  iconSize?: number;
  /** Cover image; without one the gradient and icon stand in for it. */
  uri?: string | null;
}) {
  if (uri) {
    return <Image source={{ uri }} resizeMode="cover" style={{ width, height, borderRadius: radius }} />;
  }
  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width, height, borderRadius: radius, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name={icon} size={iconSize} color={Colors.white} strokeWidth={1.5} />
    </LinearGradient>
  );
}

export function ComingSoon({ title, icon, description }: { title: string; icon: IconName; description: string }) {
  return (
    <View style={styles.soon}>
      <View style={styles.soonBadge}>
        <Icon name={icon} size={34} color={Colors.primary} strokeWidth={1.6} />
      </View>
      <Text style={styles.soonTitle}>{title}</Text>
      <Text style={styles.soonLabel}>Muy pronto</Text>
      <Text style={styles.soonText}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  banner: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 10,
    boxShadow: Shadows.raised,
  },
  bannerText: { fontFamily: Fonts.serifSemiBold, fontSize: 15, color: Colors.white },
  header: { height: 52, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerCentered: { justifyContent: 'space-between' },
  headerTitle: { fontFamily: Fonts.title, fontSize: 20, color: Colors.primary },
  headerTitleFlex: { flex: 1 },
  headerTitleCentered: { flex: 1, textAlign: 'center', fontSize: 19 },
  headerSpacer: { width: 36 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 16,
    boxShadow: Shadows.card,
  },
  chip: { borderRadius: Radius.pill, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 6 },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary, paddingHorizontal: 16 },
  chipSmall: { paddingHorizontal: 10, paddingVertical: 4 },
  chipDisabled: { opacity: 0.45 },
  chipText: { fontFamily: Fonts.sansMedium, fontSize: 12 },
  chipTextSmall: { fontSize: 10.5 },
  tag: { backgroundColor: Colors.chip, borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  tagSmall: { borderRadius: Radius.sm, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  tagText: { fontFamily: Fonts.sansSemiBold, fontSize: 11, color: Colors.primary },
  tagTextSmall: { fontSize: 10 },
  sectionRow: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 17, color: Colors.text },
  sectionAction: { fontFamily: Fonts.sansMedium, fontSize: 13, color: Colors.primary },
  soon: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, gap: 10 },
  soonBadge: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
    marginBottom: 6,
  },
  soonTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 22, color: Colors.primary, textAlign: 'center' },
  soonLabel: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12,
    color: Colors.primary,
    backgroundColor: Colors.chip,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  soonText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted, textAlign: 'center', lineHeight: 21 },
});
