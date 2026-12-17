import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  useCelebrateAnnualWin,
  useChallengeBoard,
  type AnnualSummary,
  type BoardChallenge,
  type ChallengeAudience,
  type NarraTier,
} from '@/api/challenges';
import { AnnualCard } from '@/components/AnnualChallenge';
import { AnnualWinCelebration } from '@/components/AnnualWinCelebration';
import { ChallengeArt, NarraCoin } from '@/components/art/ChallengeArt';
import { Icon } from '@/components/Icon';
import { Chip } from '@/components/ui';
import { formatShortDay } from '@/lib/diaryMonth';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

export const AUDIENCES: { value: ChallengeAudience; label: string }[] = [
  { value: 'todos', label: 'Para todos' },
  { value: 'expertos', label: 'Lectores expertos' },
  { value: 'club', label: 'Club de lectura' },
  { value: 'comunidad', label: 'De la comunidad' },
];

/** The challenges of the Retos tab, by audience. `header` goes on top. */
export function ChallengeBoard({ header }: { header: ReactNode }) {
  const board = useChallengeBoard();
  useRefreshOnFocus(board.refresh);
  const [audience, setAudience] = useState<ChallengeAudience>('todos');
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
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {AUDIENCES.map((a) => (
          <Chip key={a.value} label={a.label} active={audience === a.value} onPress={() => setAudience(a.value)} />
        ))}
      </ScrollView>
      <View style={styles.pad}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/retos/nuevo')}
          style={({ pressed }) => [styles.create, pressed && styles.pressed]}
        >
          <Icon name="plus" size={18} color={Colors.white} />
          <Text style={styles.createText}>Crear reto</Text>
        </Pressable>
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
          <ChallengeCards
            items={board.data.items.filter((c) => c.audience === audience)}
            annual={audience === 'todos' ? (board.data.annual ?? undefined) : undefined}
          />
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
export function ChallengeProgress({ challenge }: { challenge: BoardChallenge }) {
  const ratio = challenge.target > 0 ? Math.min(challenge.progress / challenge.target, 1) : 0;
  return (
    <View style={styles.progressRow}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(ratio, 0.04) * 100}%` }]} />
      </View>
      <Text style={styles.progressText}>{`${challenge.progress}/${challenge.target}`}</Text>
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
      <ChallengeArt art={challenge.art} imageUrl={challenge.imageUrl} size={68} />
      <View style={styles.body}>
        <Text style={styles.title}>{challenge.title}</Text>
        {challenge.description ? <Text style={styles.description}>{challenge.description}</Text> : null}
        {challenge.createdBy ? (
          <Text style={styles.meta}>
            {`De ${challenge.createdBy.displayName}${challenge.endsOn ? ` · hasta el ${formatShortDay(challenge.endsOn)}` : ''}`}
          </Text>
        ) : null}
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
  pad: { paddingHorizontal: 20 },
  chips: { gap: 8, paddingHorizontal: 20, paddingBottom: 18 },
  cards: { gap: 14 },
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
  description: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 18, color: Colors.textBody },
  meta: { fontFamily: Fonts.sansMedium, fontSize: 12, color: Colors.textMuted },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  track: { flex: 1, height: 8, borderRadius: Radius.pill, backgroundColor: Colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radius.pill, backgroundColor: Colors.primary },
  progressText: { fontFamily: Fonts.sansMedium, fontSize: 13, color: Colors.textSecondary },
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
  create: {
    marginBottom: 18,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: 22,
    paddingVertical: 12,
    boxShadow: Shadows.raised,
  },
  createText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.white },
  pressed: { opacity: 0.85 },
});
