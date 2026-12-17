import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { AnnualLeader, AnnualSummary } from '@/api/challenges';
import { Crown } from '@/components/art/ChallengeArt';
import { Icon } from '@/components/Icon';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

const books = (n: number) => `${n} ${n === 1 ? 'libro' : 'libros'}`;

export const annualTitle = (year: number) => `Más libros leídos de ${year}`;
export const ANNUAL_SUBTITLE = 'Todos participan · se cierra el 31 de diciembre a las 12:00';

/** The lines under the title: the reader's place and the leader, or the winner once closed. */
export function annualStatusLines({
  closed, me, leader,
}: {
  closed: boolean;
  me: { position: number; books: number } | null;
  leader: AnnualLeader | null;
}): string[] {
  if (closed) {
    return [leader ? `Reto cerrado · Ganador: ${leader.displayName} (${books(leader.books)})` : 'Reto cerrado · Sin ganador este año'];
  }
  return [
    me ? `Vas el n.º ${me.position} con ${books(me.books)}` : 'Aún no has terminado ningún libro este año',
    leader ? `En cabeza: ${leader.displayName} (${books(leader.books)})` : 'Nadie ha terminado aún ningún libro',
  ];
}

/** The card of the annual challenge «Más libros leídos del año», first in «Para todos». */
export function AnnualCard({ summary }: { summary: AnnualSummary }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/retos/anual')}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.badge}>
        <Crown size={40} />
      </View>
      <View style={styles.body}>
        <Text style={styles.title}>{annualTitle(summary.year)}</Text>
        <Text style={styles.subtitle}>{ANNUAL_SUBTITLE}</Text>
        {annualStatusLines(summary).map((line) => (
          <Text key={line} style={styles.line}>
            {line}
          </Text>
        ))}
      </View>
      <Icon name="chevronRight" size={20} color={Colors.primary} strokeWidth={2} />
      <View style={styles.ribbon}>
        <Text style={styles.ribbonText}>Reto anual</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 18,
    paddingLeft: 12,
    paddingRight: 10,
    backgroundColor: Colors.chip,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.gold,
    boxShadow: Shadows.card,
  },
  badge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 3 },
  title: { fontFamily: Fonts.serifBold, fontSize: 18, color: Colors.primary },
  subtitle: { fontFamily: Fonts.sansMedium, fontSize: 12, color: Colors.textMuted },
  line: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 18, color: Colors.textBody },
  ribbon: {
    position: 'absolute',
    top: -10,
    left: 10,
    backgroundColor: Colors.primary,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 3,
    transform: [{ rotate: '-4deg' }],
    boxShadow: Shadows.raised,
  },
  ribbonText: { fontFamily: Fonts.serifSemiBold, fontSize: 12, color: Colors.white },
  pressed: { opacity: 0.85 },
});
