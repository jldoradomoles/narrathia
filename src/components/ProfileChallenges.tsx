import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useChallengeBoard, type AnnualSummary, type BoardChallenge } from '@/api/challenges';
import { annualTitle } from '@/components/AnnualChallenge';
import { ChallengeProgress } from '@/components/ChallengeBoard';
import { ChallengeArt, Crown } from '@/components/art/ChallengeArt';
import { Icon } from '@/components/Icon';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts } from '@/theme';

/** The challenges of the Retos tab in the profile, with the reader's progress. Each one opens its page. */
export function ProfileChallenges() {
  const board = useChallengeBoard();
  useRefreshOnFocus(board.refresh);

  if (board.state === 'loading') {
    return <ActivityIndicator color={Colors.primary} style={styles.status} accessibilityLabel="Cargando tus retos" />;
  }
  if (board.state === 'error') {
    return (
      <View style={styles.status}>
        <Text style={styles.message}>No se pudieron cargar tus retos</Text>
        <Pressable accessibilityRole="button" onPress={board.reload} hitSlop={8}>
          <Text style={styles.retry}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }
  const { items, annual } = board.data;
  if (items.length === 0 && !annual) {
    return <Text style={[styles.message, styles.status]}>No hay retos por ahora</Text>;
  }
  return (
    <View style={styles.list}>
      {annual ? <AnnualRow summary={annual} /> : null}
      {items.map((c, i) => (
        <ChallengeRow key={c.id} challenge={c} divided={i > 0 || !!annual} />
      ))}
    </View>
  );
}

function AnnualRow({ summary: { year, me } }: { summary: AnnualSummary }) {
  return (
    <Row
      art={<Crown size={40} />}
      title={annualTitle(year)}
      onPress={() => router.push({ pathname: '/retos/anual', params: { fromTab: 'perfil' } })}
    >
      <Text style={styles.detail}>
        {me
          ? `${me.position}.º puesto · ${me.books} ${me.books === 1 ? 'libro' : 'libros'}`
          : 'Aún no has terminado ningún libro este año'}
      </Text>
    </Row>
  );
}

function ChallengeRow({ challenge, divided }: { challenge: BoardChallenge; divided: boolean }) {
  return (
    <Row
      art={<ChallengeArt art={challenge.art} size={40} />}
      title={challenge.title}
      divided={divided}
      onPress={() => router.push({ pathname: '/retos/[id]', params: { id: challenge.id, fromTab: 'perfil' } })}
    >
      {challenge.status === 'completed' ? (
        <View style={styles.done}>
          <Icon name="check" size={13} color={Colors.primary} strokeWidth={2.4} />
          <Text style={styles.doneText}>Completado</Text>
        </View>
      ) : (
        <ChallengeProgress challenge={challenge} />
      )}
    </Row>
  );
}

function Row({
  art, title, divided = false, onPress, children,
}: {
  art: ReactNode;
  title: string;
  divided?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, divided && styles.divided, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.art}>{art}</View>
      <View style={styles.body}>
        <Text style={styles.title}>{title}</Text>
        {children}
      </View>
      <Icon name="chevronRight" size={16} color={Colors.primary} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 12, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  divided: { borderTopWidth: 1, borderTopColor: Colors.divider },
  art: { width: 44, alignItems: 'center' },
  body: { flex: 1, gap: 2 },
  title: { fontFamily: Fonts.serifSemiBold, fontSize: 14, color: Colors.text },
  detail: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.textSecondary },
  done: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  doneText: { fontFamily: Fonts.sansSemiBold, fontSize: 12, color: Colors.primary },
  status: { paddingVertical: 14, alignItems: 'center', gap: 6 },
  message: { fontFamily: Fonts.sansItalic, fontSize: 11, color: Colors.textMuted, textAlign: 'center' },
  retry: { fontFamily: Fonts.sansSemiBold, fontSize: 12, color: Colors.primary },
});
