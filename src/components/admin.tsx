import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMe } from '@/api/me';
import { Icon, type IconName } from '@/components/Icon';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/** Shows its children only to admins (users.role = 'admin'); everyone else is told they have no access. */
export function AdminGate({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.state === 'loading') return <ActivityIndicator color={Colors.primary} style={styles.status} accessibilityLabel="Cargando" />;
  if (me.state === 'error') return <Text style={styles.statusText}>No se pudo comprobar tu cuenta</Text>;
  if (me.data.role !== 'admin') return <Text style={styles.statusText}>No tienes acceso a esta sección</Text>;
  return <>{children}</>;
}

/** A row of the panel's menu. */
export function AdminMenuRow({ icon, title, subtitle, onPress }: { icon: IconName; title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.menuRow, pressed && styles.pressed]}
    >
      <View style={styles.menuIcon}>
        <Icon name={icon} size={18} color={Colors.primary} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSubtitle}>{subtitle}</Text>
      </View>
      <Icon name="chevronRight" size={16} color={Colors.textSecondary} />
    </Pressable>
  );
}

/** Search box that reports what was typed 300 ms after the admin stops typing. */
export function AdminSearch({ placeholder, onSearch }: { placeholder: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const t = setTimeout(() => onSearch(text), 300);
    return () => clearTimeout(t);
  }, [text, onSearch]);
  return (
    <View style={[styles.card, styles.search]}>
      <Icon name="search" size={16} color={Colors.textSecondary} />
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={placeholder}
        placeholderTextColor={Colors.textSecondary}
        style={styles.searchInput}
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );
}

/** Loading, error and empty states of an admin list, and its «Cargar más» button. */
export function AdminListState({
  state,
  empty,
  count,
  onRetry,
}: {
  state: 'loading' | 'error' | 'ready';
  empty: string;
  count: number;
  onRetry: () => void;
}) {
  if (state === 'loading') return <ActivityIndicator color={Colors.primary} style={styles.status} accessibilityLabel="Cargando" />;
  if (state === 'error') {
    return (
      <View style={styles.status}>
        <Text style={styles.statusText}>No se pudo cargar la lista</Text>
        <AdminButton label="Reintentar" onPress={onRetry} />
      </View>
    );
  }
  if (count === 0) return <Text style={styles.statusText}>{empty}</Text>;
  return null;
}

export function AdminLoadMore({ hasMore, loading, onPress }: { hasMore: boolean; loading: boolean; onPress: () => void }) {
  if (!hasMore) return null;
  return (
    <View style={styles.loadMore}>
      {loading ? <ActivityIndicator color={Colors.primary} /> : <AdminButton label="Cargar más" onPress={onPress} />}
    </View>
  );
}

/** Small pill button: `danger` for deleting and banning. */
export function AdminButton({
  label,
  onPress,
  tone = 'plain',
  disabled,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  tone?: 'plain' | 'danger' | 'primary';
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        tone === 'danger' && styles.buttonDanger,
        tone === 'primary' && styles.buttonPrimary,
        (pressed || disabled) && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonText, tone !== 'plain' && styles.buttonTextLight]}>{label}</Text>
    </Pressable>
  );
}

/** «17 dic 2026» */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const adminStyles = StyleSheet.create({
  content: { paddingHorizontal: 14, paddingBottom: 24, gap: 10 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
    padding: 12,
    gap: 6,
  },
  meta: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.textSecondary },
  title: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.text },
  body: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.text },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  error: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.primary, textAlign: 'center' },
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  status: { marginTop: 24, alignItems: 'center', gap: 10 },
  statusText: { marginTop: 24, fontFamily: Fonts.sans, fontSize: 14, color: Colors.textSecondary, textAlign: 'center' },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
  },
  pressed: { opacity: 0.7 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    backgroundColor: Colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.text },
  menuSubtitle: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 4 },
  searchInput: { flex: 1, fontFamily: Fonts.sans, fontSize: 14, color: Colors.text, paddingVertical: 8 },
  loadMore: { alignItems: 'center', marginTop: 4 },
  button: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.chipBorder,
    backgroundColor: Colors.card,
  },
  buttonDanger: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  buttonPrimary: { backgroundColor: Colors.primary, borderColor: Colors.primary, boxShadow: Shadows.raised },
  buttonText: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.primary },
  buttonTextLight: { color: Colors.white },
});
