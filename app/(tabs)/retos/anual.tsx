import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAnnualRanking } from '@/api/challenges';
import { Crown } from '@/components/art/ChallengeArt';
import { ANNUAL_QUESTION, AnnualDetails, annualTitle } from '@/components/AnnualChallenge';
import { Standings } from '@/components/Ranking';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts } from '@/theme';

/** Standings of the annual challenge «El gran reto lector». */
export default function AnnualChallengeScreen() {
  const ranking = useAnnualRanking();
  useRefreshOnFocus(ranking.refresh);

  return (
    <Screen header={<ScreenHeader title="Reto anual" />}>
      {ranking.state === 'loading' ? (
        <ActivityIndicator color={Colors.primary} style={styles.status} accessibilityLabel="Cargando la clasificación" />
      ) : ranking.state === 'error' ? (
        <View style={styles.status}>
          <Text style={styles.statusText}>No se pudo cargar la clasificación</Text>
          <Pressable accessibilityRole="button" onPress={ranking.reload} hitSlop={8}>
            <Text style={styles.retryText}>Reintentar</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.pad}>
          <View style={styles.hero}>
            <Crown size={56} />
            <Text accessibilityRole="header" style={styles.title}>
              {annualTitle(ranking.data.year)}
            </Text>
            <Text style={styles.question}>{ANNUAL_QUESTION}</Text>
          </View>
          <View style={styles.details}>
            <AnnualDetails
              year={ranking.data.year}
              closed={ranking.data.closed}
              me={ranking.data.items.find((r) => r.isMe) ?? null}
              leader={
                ranking.data.closed
                  ? ranking.data.winner
                  : (ranking.data.items.find((r) => r.position === 1) ?? null)
              }
            />
          </View>
          <Standings
            readers={ranking.data.items.map((r) => ({ ...r, rank: r.position, value: r.books }))}
            unit="books"
            empty="Nadie ha terminado aún ningún libro este año"
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 20, paddingBottom: 28 },
  hero: { alignItems: 'center', gap: 4, marginTop: 8, marginBottom: 14 },
  title: { fontFamily: Fonts.title, fontSize: 24, color: Colors.primary, textAlign: 'center', marginTop: 6 },
  question: { fontFamily: Fonts.sansItalic, fontSize: 15, lineHeight: 21, color: Colors.textBody, textAlign: 'center' },
  details: { marginBottom: 20 },
  status: { paddingVertical: 16, alignItems: 'center', gap: 6 },
  statusText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted, textAlign: 'center' },
  retryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
});
