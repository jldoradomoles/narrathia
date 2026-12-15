import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Screen } from '@/components/Screen';
import { CircleButton } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

const AREAS: { label: string; icon: IconName; href: Href }[] = [
  { label: 'Mi biblioteca', icon: 'book', href: '/biblioteca' },
  { label: 'Retos de lectura', icon: 'target', href: '/retos' },
  { label: 'Mis logros', icon: 'trophy', href: '/perfil' },
  { label: 'Club de lectura', icon: 'calendarDots', href: { pathname: '/comunidad', params: { seccion: 'clubs' } } },
  { label: 'Comunidad lectora', icon: 'users', href: '/comunidad' },
  { label: 'Diario lector', icon: 'fileText', href: '/inicio/diario' },
];

export default function InicioScreen() {
  const rows = [AREAS.slice(0, 2), AREAS.slice(2, 4), AREAS.slice(4, 6)];
  return (
    <Screen>
      <View style={styles.topBar}>
        <CircleButton icon="user" label="Perfil" size={40} onPress={() => router.navigate('/perfil')} />
        <CircleButton icon="bell" label="Notificaciones" size={40} />
      </View>

      <View style={styles.logoBox}>
        <Image
          source={require('../../../assets/images/narrathia-logo-transparente.png')}
          style={styles.logo}
          contentFit="contain"
          accessibilityLabel="Narrathia"
        />
      </View>

      <View style={styles.grid}>
        {rows.map((row) => (
          <View key={row[0].label} style={styles.row}>
            {row.map((area) => (
              <Tile key={area.label} {...area} />
            ))}
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/inicio/descubrir')}
          style={({ pressed }) => [styles.tileBase, styles.tileWide, pressed && styles.pressed]}
        >
          <Icon name="search" size={24} color={Colors.primary} strokeWidth={1.7} />
          <Text style={styles.tileText}>Descubrir</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

function Tile({ label, icon, href }: (typeof AREAS)[number]) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate(href)}
      style={({ pressed }) => [styles.tileBase, styles.tile, pressed && styles.pressed]}
    >
      <Icon name={icon} size={26} color={Colors.primary} strokeWidth={1.7} />
      <Text style={styles.tileText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topBar: {
    height: 52,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoBox: { height: 200, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  logo: { width: 220, height: 184 },
  grid: { paddingHorizontal: 16, gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, height: 92 },
  tileBase: {
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    boxShadow: Shadows.card,
  },
  tileWide: { height: 60, flexDirection: 'row', gap: 10 },
  tileText: { fontFamily: Fonts.sansMedium, fontSize: 12, color: Colors.text, textAlign: 'center' },
  pressed: { opacity: 0.85 },
});
