import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ClubList } from '@/components/ClubList';
import { ForumFeed } from '@/components/ForumFeed';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { SectionSwitch } from '@/components/SectionSwitch';
import { BackButton } from '@/components/ui';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

type Section = 'foro' | 'clubs';

const SECTIONS = [
  { value: 'foro', label: 'Foro' },
  { value: 'clubs', label: 'Clubs' },
] as const;

/** Comunidad: the global forum or the reading clubs, chosen with the switch (`seccion=clubs` opens the clubs). */
export default function ComunidadScreen() {
  const { seccion } = useLocalSearchParams<{ seccion?: string }>();
  const section: Section = seccion === 'clubs' ? 'clubs' : 'foro';
  const choose = (next: Section) => router.setParams({ seccion: next === 'clubs' ? 'clubs' : undefined });

  const topBar = (
    <View style={styles.topBar}>
      <BackButton />
      <SectionSwitch options={SECTIONS} value={section} onChange={choose} />
      <View style={styles.side} />
    </View>
  );

  return (
    <Screen scroll={false}>
      {section === 'foro' ? (
        <ForumFeed
          header={
            <View>
              {topBar}
              <View style={styles.hero}>
                <View style={styles.badge}>
                  <Icon name="chat" size={30} color={Colors.primary} strokeWidth={1.6} />
                </View>
                <View style={styles.ribbon}>
                  <Text accessibilityRole="header" style={styles.title}>
                    El Foro de Narrathia
                  </Text>
                </View>
                <Text style={styles.subtitle}>Comparte, comenta, pregunta y recomienda lo que quieras sobre tus lecturas.</Text>
              </View>
            </View>
          }
        />
      ) : (
        <ClubList
          header={
            <View>
              {topBar}
              <View style={styles.hero}>
                <View style={styles.badge}>
                  <Icon name="users" size={28} color={Colors.primary} strokeWidth={1.6} />
                </View>
                <View style={styles.ribbon}>
                  <Text accessibilityRole="header" style={styles.title}>
                    Clubes de lectura
                  </Text>
                </View>
                <Text style={[styles.subtitle, styles.subtitleItalic]}>
                  Únete a lectores con tus mismos gustos literarios, comparte tus lecturas e intercambia opiniones.
                </Text>
              </View>
            </View>
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: { height: 52, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
  hero: { alignItems: 'center', paddingHorizontal: 28, marginTop: 8 },
  badge: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: Shadows.card,
    zIndex: 1,
    marginBottom: -12,
  },
  ribbon: {
    backgroundColor: Colors.chip,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.gold,
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 8,
    boxShadow: Shadows.card,
  },
  title: { fontFamily: Fonts.title, fontSize: 26, color: Colors.primary, textAlign: 'center' },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: Colors.text,
    textAlign: 'center',
    marginTop: 14,
    marginBottom: 16,
  },
  subtitleItalic: { fontFamily: Fonts.sansItalic },
  side: { width: 40 },
});
