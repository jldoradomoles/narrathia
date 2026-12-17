import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { coverColors } from '@/api/books';
import { useDiaryMonth, type DiaryFigure, type DiaryReview } from '@/api/diary';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Card, Cover, ScreenHeader, SectionTitle, Stars } from '@/components/ui';
import { toIsoDay } from '@/lib/dates';
import { currentMonthKey, formatDiaryMonth, formatShortDay, shiftMonth } from '@/lib/diaryMonth';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/** The user's reading month by month: books, pages and reading days (with running totals) and their reviews. */
export default function DiarioScreen() {
  const now = new Date();
  const thisMonth = currentMonthKey(now);
  const [month, setMonth] = useState(thisMonth);
  const diary = useDiaryMonth(month, toIsoDay(now));
  useRefreshOnFocus(diary.refresh);
  const isCurrent = month >= thisMonth;

  return (
    <Screen header={<ScreenHeader title="Mi diario lector" icon="calendar" />}>
      <View style={styles.pad}>
        <Card style={styles.month}>
          <View style={styles.monthHead}>
            <Text style={styles.monthTitle}>{formatDiaryMonth(month)}</Text>
            <View style={styles.monthNav}>
              <SmallRound icon="chevronLeft" label="Mes anterior" onPress={() => setMonth((m) => shiftMonth(m, -1))} />
              <SmallRound
                icon="chevronRight"
                label="Mes siguiente"
                disabled={isCurrent}
                onPress={() => setMonth((m) => (m >= thisMonth ? m : shiftMonth(m, 1)))}
              />
            </View>
          </View>
          {diary.state === 'ready' ? (
            <View style={styles.stats}>
              <Stat figure={diary.data.books} label={'libros\nleídos'} />
              <Stat figure={diary.data.pages} label={'páginas\nleídas'} />
              <Stat figure={diary.data.days} label={'días\nleyendo'} />
            </View>
          ) : diary.state === 'loading' ? (
            <ActivityIndicator color={Colors.primary} style={styles.loading} />
          ) : (
            <View style={styles.failed}>
              <Text style={styles.failedText}>No se pudo cargar tu diario</Text>
              <Pressable accessibilityRole="button" onPress={diary.reload} hitSlop={8}>
                <Text style={styles.retryText}>Reintentar</Text>
              </Pressable>
            </View>
          )}
        </Card>
      </View>

      {diary.state === 'ready' ? (
        <>
          <View style={styles.sectionGap}>
            <SectionTitle title="Opiniones del mes" />
          </View>
          <View style={[styles.pad, styles.entries]}>
            {diary.data.reviews.length ? (
              diary.data.reviews.map((review) => <ReviewEntry key={review.id} review={review} />)
            ) : (
              <Text style={styles.empty}>Este mes no hay opiniones.</Text>
            )}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function Stat({ figure, label }: { figure: DiaryFigure; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{figure.month}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statTotal}>{`${figure.total} en total`}</Text>
    </View>
  );
}

function ReviewEntry({ review }: { review: DiaryReview }) {
  const { book } = review;
  const body = review.body?.trim();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/biblioteca/${book.id}`)}
      style={({ pressed }) => [styles.entry, pressed && { opacity: 0.85 }]}
    >
      <Cover colors={coverColors(book.id)} uri={book.coverUrl} width={48} height={66} />
      <View style={styles.entryBody}>
        <View style={styles.entryHead}>
          <View style={styles.flex}>
            <Text style={styles.entryTitle}>{book.title}</Text>
            <Text style={styles.entryAuthor}>{book.author}</Text>
          </View>
          <Text style={styles.entryWhen}>{formatShortDay(review.date)}</Text>
        </View>
        {body ? <Text style={styles.entryText}>{body}</Text> : null}
        <View style={styles.entryStars}>
          <Stars value={review.rating} />
        </View>
      </View>
    </Pressable>
  );
}

function SmallRound({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: 'chevronLeft' | 'chevronRight';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={[styles.smallRound, disabled && styles.smallRoundDisabled]}
    >
      <Icon name={icon} size={12} color={Colors.primary} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 16 },
  flex: { flex: 1 },
  month: { marginTop: 4 },
  monthHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  monthTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 16, color: Colors.text },
  monthNav: { flexDirection: 'row', gap: 6 },
  smallRound: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallRoundDisabled: { opacity: 0.4 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: Colors.chip, borderRadius: Radius.md, padding: 12, alignItems: 'center' },
  statValue: { fontFamily: Fonts.serifBold, fontSize: 24, color: Colors.primary },
  statLabel: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    lineHeight: 14,
    color: Colors.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  statTotal: {
    fontFamily: Fonts.sansMedium,
    fontSize: 10.5,
    color: Colors.textSecondary,
    marginTop: 6,
    textAlign: 'center',
  },
  loading: { paddingVertical: 28 },
  failed: { alignItems: 'center', gap: 8, paddingVertical: 16 },
  failedText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.text, textAlign: 'center' },
  retryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  sectionGap: { paddingTop: 16 },
  entries: { gap: 10 },
  empty: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingVertical: 12 },
  entry: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 16,
    boxShadow: Shadows.card,
  },
  entryBody: { flex: 1, minWidth: 0 },
  entryHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  entryTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.text, marginBottom: 2 },
  entryAuthor: { fontFamily: Fonts.sans, fontSize: 11.5, color: Colors.textMuted },
  entryWhen: { fontFamily: Fonts.sans, fontSize: 11, color: Colors.textFaint },
  entryText: { fontFamily: Fonts.sans, fontSize: 12.5, lineHeight: 19, color: Colors.textSoft, marginTop: 8 },
  entryStars: { marginTop: 8 },
});
