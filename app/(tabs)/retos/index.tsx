import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Crown } from '@/components/art/ChallengeArt';
import { ChallengeBoard } from '@/components/ChallengeBoard';
import { Icon } from '@/components/Icon';
import { Ranking } from '@/components/Ranking';
import { Screen } from '@/components/Screen';
import { BackButton } from '@/components/ui';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

type Section = 'retos' | 'ranking';

/** Retos: the reading challenges or the Narras ranking, chosen with the switch (`seccion=ranking` opens the ranking). */
export default function RetosScreen() {
  const { seccion } = useLocalSearchParams<{ seccion?: string }>();
  const section: Section = seccion === 'ranking' ? 'ranking' : 'retos';
  const choose = (next: Section) => router.setParams({ seccion: next === 'ranking' ? 'ranking' : undefined });

  const topBar = (
    <View style={styles.topBar}>
      <BackButton />
      <View style={styles.switch}>
        {(['retos', 'ranking'] as const).map((s) => (
          <Pressable
            key={s}
            accessibilityRole="button"
            accessibilityState={{ selected: section === s }}
            onPress={() => choose(s)}
            style={[styles.option, section === s && styles.optionActive]}
          >
            <Text style={[styles.optionText, section === s && styles.optionTextActive]}>
              {s === 'retos' ? 'Retos' : 'Ranking'}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.side} />
    </View>
  );

  const hero = (badge: ReactNode, title: string, subtitle: string) => (
    <View>
      {topBar}
      <View style={styles.hero}>
        <View style={styles.badge}>{badge}</View>
        <View style={styles.ribbon}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
        </View>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </View>
  );

  return (
    <Screen scroll={false}>
      {section === 'retos' ? (
        <ChallengeBoard
          header={hero(
            <Icon name="trophy" size={28} color={Colors.primary} strokeWidth={1.6} />,
            'Retos Narrathia',
            'Elige un reto y disfruta leyendo',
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
  title: { fontFamily: Fonts.serifBold, fontSize: 26, color: Colors.primary, textAlign: 'center' },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: Colors.text,
    textAlign: 'center',
    marginTop: 14,
    marginBottom: 16,
  },
  switch: {
    flex: 1,
    flexDirection: 'row',
    alignSelf: 'center',
    marginHorizontal: 12,
    backgroundColor: Colors.chip,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.chipBorder,
    padding: 3,
  },
  option: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: Radius.pill },
  optionActive: { backgroundColor: Colors.primary, boxShadow: Shadows.raised },
  optionText: { fontFamily: Fonts.sansMedium, fontSize: 14, color: Colors.textSecondary },
  optionTextActive: { fontFamily: Fonts.sansSemiBold, color: Colors.white },
  side: { width: 40 },
});
