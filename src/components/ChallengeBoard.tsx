import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  useCelebrateAnnualWin,
  useChallengeBoard,
  type AnnualSummary,
  type BoardChallenge,
  type NarraTier,
} from '@/api/challenges';
import { AnnualCard } from '@/components/AnnualChallenge';
import { AnnualWinCelebration } from '@/components/AnnualWinCelebration';
import { ChallengeArt, NarraCoin } from '@/components/art/ChallengeArt';
import { Icon } from '@/components/Icon';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/** The challenges of the Retos tab, the annual one first. `header` goes on top. */
export function ChallengeBoard({ header }: { header: ReactNode }) {
  const board = useChallengeBoard();
  useRefreshOnFocus(board.refresh);
  const celebrate = useCelebrateAnnualWin();
  const [celebrated, setCelebrated] = useState<number | null>(null);
  const win = board.state === 'ready' ? board.data.annualWin : null;
  const closeCelebration = () => {
    if (!win) return;
    setCelebrated(win.year);
    // If it fails, the celebration shows again next time.
    celebrate(win.year).catch(() => {});
  };

  return (
    <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
      {header}
      <View style={styles.pad}>
        {board.state === 'loading' ? (
          <ActivityIndicator color={Colors.primary} style={styles.status} accessibilityLabel="Cargando los retos" />
        ) : board.state === 'error' ? (
          <View style={styles.status}>
            <Text style={styles.statusText}>No se pudieron cargar los retos</Text>
            <Pressable accessibilityRole="button" onPress={board.reload} hitSlop={8}>
              <Text style={styles.retryText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : (
          <ChallengeCards items={board.data.items} annual={board.data.annual ?? undefined} />
        )}
      </View>
      {win && celebrated !== win.year ? <AnnualWinCelebration win={win} onClose={closeCelebration} /> : null}
    </ScrollView>
  );
}

function ChallengeCards({ items, annual }: { items: BoardChallenge[]; annual?: AnnualSummary }) {
  if (items.length === 0 && !annual) return <Text style={[styles.statusText, styles.status]}>No hay retos aquí por ahora</Text>;
  return (
    <View style={styles.cards}>
      {annual ? <AnnualCard summary={annual} /> : null}
      {items.map((c) => (
        <ChallengeCard key={c.id} challenge={c} />
      ))}
    </View>
  );
}

/** The bar and «progress/target» of a challenge. */
export function ChallengeProgress({ challenge, fontSize = 13 }: { challenge: BoardChallenge; fontSize?: number }) {
  const ratio = challenge.target > 0 ? Math.min(challenge.progress / challenge.target, 1) : 0;
  return (
    <View style={styles.progressRow}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(ratio, 0.04) * 100}%` }]} />
      </View>
      <Text style={[styles.progressText, { fontSize }]}>{`${challenge.progress}/${challenge.target}`}</Text>
    </View>
  );
}

/** The coin with the Narras a challenge gives. */
export function RewardCoin({ reward, tier }: { reward: number; tier: NarraTier }) {
  return (
    <View style={styles.reward}>
      <NarraCoin size={34} tier={tier} />
      <Text style={styles.rewardText}>{`+${reward}`}</Text>
    </View>
  );
}

function ChallengeCard({ challenge }: { challenge: BoardChallenge }) {
  const done = challenge.status === 'completed';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/retos/[id]', params: { id: challenge.id } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <ChallengeArt art={challenge.art} size={68} />
      <View style={styles.body}>
        <Text style={styles.title}>{challenge.title}</Text>
        {challenge.description ? <Text style={styles.description}>{challenge.description}</Text> : null}
        {done ? (
          <View style={styles.done}>
            <Icon name="check" size={14} color={Colors.primary} strokeWidth={2.4} />
            <Text style={styles.doneText}>Completado</Text>
          </View>
        ) : (
          <ChallengeProgress challenge={challenge} />
        )}
      </View>
      <RewardCoin reward={challenge.reward} tier={challenge.tier} />
      <Icon name="chevronRight" size={20} color={Colors.primary} strokeWidth={2} />
      {challenge.isMonthly ? (
        <View style={styles.monthly}>
          <Text style={styles.monthlyText}>Reto mensual</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 28 },
  // Room for the ribbon of the first card.
  pad: { paddingHorizontal: 20, paddingTop: 6 },
  cards: { gap: 18 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 16,
    paddingLeft: 12,
    paddingRight: 10,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.goldLight,
    boxShadow: Shadows.card,
  },
  body: { flex: 1, gap: 4 },
  title: { fontFamily: Fonts.serifBold, fontSize: 18, color: Colors.primary },
  description: { fontFamily: Fonts.sansItalic, fontSize: 13, lineHeight: 18, color: Colors.textBody },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  track: { flex: 1, height: 8, borderRadius: Radius.pill, backgroundColor: Colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radius.pill, backgroundColor: Colors.primary },
  progressText: { fontFamily: Fonts.sansMedium, color: Colors.textSecondary },
  done: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  doneText: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.primary },
  reward: { alignItems: 'center', gap: 2 },
  rewardText: { fontFamily: Fonts.serifBold, fontSize: 16, color: Colors.primary },
  monthly: {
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
  monthlyText: { fontFamily: Fonts.serifSemiBold, fontSize: 12, color: Colors.white },
  status: { paddingVertical: 16, alignItems: 'center', gap: 6 },
  statusText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted, textAlign: 'center' },
  retryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  pressed: { opacity: 0.85 },
});
