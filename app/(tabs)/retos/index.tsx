import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Crown, Trophy } from '@/components/art/ChallengeArt';
import { ChallengeBoard } from '@/components/ChallengeBoard';
import { Ranking } from '@/components/Ranking';
import { Screen } from '@/components/Screen';
import { SectionSwitch } from '@/components/SectionSwitch';
import { BackButton } from '@/components/ui';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

type Section = 'retos' | 'ranking';

const SECTIONS = [
  { value: 'retos', label: 'Retos' },
  { value: 'ranking', label: 'Ranking' },
] as const;

/** Retos: the reading challenges or the Narras ranking, chosen with the switch (`seccion=ranking` opens the ranking). */
export default function RetosScreen() {
  const { seccion } = useLocalSearchParams<{ seccion?: string }>();
  const section: Section = seccion === 'ranking' ? 'ranking' : 'retos';
  const choose = (next: Section) => router.setParams({ seccion: next === 'ranking' ? 'ranking' : undefined });

  const topBar = (
    <View style={styles.topBar}>
      <BackButton />
      <SectionSwitch options={SECTIONS} value={section} onChange={choose} />
      <View style={styles.side} />
    </View>
  );

  const hero = (badge: ReactNode, title: string, subtitle: string, italic = false) => (
    <View>
      {topBar}
      <View style={styles.hero}>
        <View style={styles.badge}>{badge}</View>
        <View style={styles.ribbon}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
        </View>
        <Text style={[styles.subtitle, italic && styles.subtitleItalic]}>{subtitle}</Text>
      </View>
    </View>
  );

  return (
    <Screen scroll={false}>
      {section === 'retos' ? (
        <ChallengeBoard
          header={hero(
            <Trophy size={44} />,
            'Retos Narrathia',
            'Elige un reto y disfruta leyendo',
            true,
          )}
        />
      ) : (
        <Ranking
          header={hero(<Crown size={34} />, 'Ranking Narrathia', 'Gana Narras leyendo y sube puestos')}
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
