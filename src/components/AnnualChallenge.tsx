import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { AnnualLeader, AnnualSummary } from '@/api/challenges';
import { Crown } from '@/components/art/ChallengeArt';
import { Icon } from '@/components/Icon';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

const books = (n: number) => `${n} ${n === 1 ? 'libro' : 'libros'}`;

export const annualTitle = (year: number) => `El gran reto lector ${year}`;
export const ANNUAL_QUESTION = '¿Cuántos libros conseguirás leer este año?';

/** The dates of the challenge, the reader's place and the leader, or the winner once closed. */
export function AnnualDetails({
  year, closed, me, leader,
}: {
  year: number;
  closed: boolean;
  me: { position: number; books: number } | null;
  leader: AnnualLeader | null;
}) {
  const leaderText = closed
    ? leader
      ? `Reto cerrado · Ganador: ${leader.displayName} (${books(leader.books)})`
      : 'Reto cerrado · Sin ganador este año'
    : leader
      ? `En cabeza: ${leader.displayName}, con ${books(leader.books)}.`
      : 'Nadie ha terminado aún ningún libro.';
  return (
    <View style={styles.details}>
      <Row art={<Icon name="calendarDots" size={18} color={Colors.gold} />}>{`Del 1 de enero al 31 de diciembre de ${year}.`}</Row>
      <Row art={<Icon name="clock" size={18} color={Colors.gold} />}>
        {`El recuento se ${closed ? 'cerró' : 'cerrará'} el 31 de diciembre a las 12:00 del mediodía.`}
      </Row>
      <View style={styles.divider} />
      {me ? (
        <>
          <View style={styles.placeRow}>
            <Text style={styles.placeLabel}>{closed ? 'Tu posición final' : 'Tu posición actual'}</Text>
            <Text style={styles.place}>{`${me.position}.º puesto`}</Text>
          </View>
          <Text style={styles.line}>{`Has registrado ${books(me.books)}.`}</Text>
        </>
      ) : (
        <Text style={styles.line}>
          {closed ? 'No terminaste ningún libro este año.' : 'Aún no has terminado ningún libro este año.'}
        </Text>
      )}
      <Row art={<Crown size={20} />}>{leaderText}</Row>
    </View>
  );
}

function Row({ art, children }: { art: ReactNode; children: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowArt}>{art}</View>
      <Text style={[styles.line, styles.rowText]}>{children}</Text>
    </View>
  );
}

/** The card of the annual challenge, first in the Retos tab. */
export function AnnualCard({ summary }: { summary: AnnualSummary }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/retos/anual')}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.head}>
        <View style={styles.body}>
          <Text style={styles.title}>{annualTitle(summary.year)}</Text>
          <Text style={styles.question}>{ANNUAL_QUESTION}</Text>
        </View>
        <Icon name="chevronRight" size={20} color={Colors.primary} strokeWidth={2} />
      </View>
      <AnnualDetails {...summary} />
      <View style={styles.ribbon}>
        <Text style={styles.ribbonText}>Reto anual</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    paddingTop: 20,
    paddingBottom: 16,
    paddingHorizontal: 16,
    backgroundColor: Colors.chip,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.gold,
    boxShadow: Shadows.card,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  body: { flex: 1, gap: 3 },
  title: { fontFamily: Fonts.serifBold, fontSize: 21, color: Colors.primary },
  question: { fontFamily: Fonts.sansItalic, fontSize: 14, lineHeight: 19, color: Colors.textBody },
  details: { gap: 8, alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowArt: { width: 20, alignItems: 'center' },
  rowText: { flex: 1 },
  divider: { height: 1, backgroundColor: Colors.divider, marginVertical: 2 },
  placeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  placeLabel: { flexShrink: 1, fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.text },
  place: { fontFamily: Fonts.serifBold, fontSize: 18, color: Colors.primary, fontVariant: ['lining-nums'] },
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
