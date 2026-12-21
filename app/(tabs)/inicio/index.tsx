import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Screen } from '@/components/Screen';
import { CircleButton } from '@/components/ui';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

const HOME_IMAGES = {
  biblioteca: require('../../../assets/images/home/mi_biblioteca.webp'),
  retos: require('../../../assets/images/home/retos_de_lectura.webp'),
  club: require('../../../assets/images/home/club_de_lectura.webp'),
  comunidad: require('../../../assets/images/home/comunidad_lectora.webp'),
  diario: require('../../../assets/images/home/diario_lector.webp'),
  glosario: require('../../../assets/images/home/glosario.webp'),
  descubrir: require('../../../assets/images/home/descubrir.webp'),
} satisfies Record<string, ImageSource>;

type HomeIcon = keyof typeof HOME_IMAGES;

const AREAS: { label: string; icon: HomeIcon; href: Href }[] = [
  { label: 'Mi biblioteca', icon: 'biblioteca', href: '/biblioteca' },
  { label: 'Retos de lectura', icon: 'retos', href: '/retos' },
  { label: 'Clubes de lectura', icon: 'club', href: { pathname: '/comunidad', params: { seccion: 'clubs' } } },
  { label: 'Comunidad lectora', icon: 'comunidad', href: '/comunidad' },
  { label: 'Mi diario lector', icon: 'diario', href: '/inicio/diario' },
  { label: 'Glosario de Narrathia', icon: 'glosario', href: '/inicio/glosario' },
];

export default function InicioScreen() {
  const rows = [AREAS.slice(0, 2), AREAS.slice(2, 4), AREAS.slice(4, 6)];
  return (
    <Screen>
      <View style={styles.topBar}>
        <CircleButton
          icon="user"
          label="Perfil"
          size={40}
          iconColor={Colors.blue}
          borderColor={Colors.blue}
          onPress={() => router.navigate('/perfil')}
        />
        <CircleButton icon="bell" label="Notificaciones" size={40} iconColor={Colors.blue} borderColor={Colors.blue} />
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
          <HomeImage icon="descubrir" size={40} />
          <Text style={styles.tileText}>Buscar y registrar</Text>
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
      <HomeImage icon={icon} size={52} />
      <Text style={styles.tileText}>{label}</Text>
    </Pressable>
  );
}

function HomeImage({ icon, size }: { icon: HomeIcon; size: number }) {
  return (
    <Image
      testID={`home-icon-${icon}`}
      source={HOME_IMAGES[icon]}
      style={{ width: size, height: size }}
      contentFit="contain"
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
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
  tile: { flex: 1, minHeight: 112, paddingHorizontal: 6, paddingVertical: 8 },
  tileBase: {
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    boxShadow: Shadows.card,
  },
  tileWide: { minHeight: 64, flexDirection: 'row', gap: 8 },
  tileText: { fontFamily: Fonts.sansMedium, fontSize: 15, color: Colors.text, textAlign: 'center' },
  pressed: { opacity: 0.85 },
});
