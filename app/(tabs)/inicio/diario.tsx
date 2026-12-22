import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { coverColors } from '@/api/books';
import { useDiaryMonth, type DiaryReview } from '@/api/diary';
import { Icon, type IconName } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Card, Cover, ScreenHeader, SectionTitle, Stars } from '@/components/ui';
import { toIsoDay } from '@/lib/dates';
import { currentMonthKey, formatDiaryMonth, formatShortDay, shiftMonth } from '@/lib/diaryMonth';
import { openBook } from '@/lib/navigation';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/** The user's reading month by month: books, pages and reading days, and their reviews. */
export default function DiarioScreen() {
  const now = new Date();
  const thisMonth = currentMonthKey(now);
  const [month, setMonth] = useState(thisMonth);
  const diary = useDiaryMonth(month, toIsoDay(now));
  useRefreshOnFocus(diary.refresh);
  const isCurrent = month >= thisMonth;

  return (
    <Screen header={<ScreenHeader title="Mi diario lector" icon="calendarPencil" />}>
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
              <Stat icon="bookOpen" value={diary.data.books.month} label="Libros terminados" color={Colors.primary} tint={Colors.primaryTint} />
              <Stat icon="book" value={diary.data.pages.month} label="Páginas leídas" color={Colors.blue} tint={Colors.blueTint} />
              <Stat icon="calendarDays" value={diary.data.days.month} label="Días de lectura" color={Colors.goldDark} tint={Colors.goldTint} />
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
            <SectionTitle title="Mis reseñas mensuales" />
          </View>
          <View style={[styles.pad, styles.entries]}>
            {diary.data.reviews.length ? (
              diary.data.reviews.map((review) => <ReviewEntry key={review.id} review={review} />)
            ) : (
              <Text style={styles.empty}>Este mes no hay reseñas.</Text>
            )}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

/** A tinted tile with an icon, a number and what it counts, all in the colour of the figure. */
function Stat({ icon, value, label, color, tint }: { icon: IconName; value: number; label: string; color: string; tint: string }) {
  return (
    <View accessible accessibilityLabel={`${value} ${label.toLowerCase()}`} style={[styles.stat, { backgroundColor: tint }]}>
      <Icon name={icon} size={20} color={color} />
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.statValue, { color }]}>
        {value}
      </Text>
      <Text style={[styles.statLabel, { color }]}>{label}</Text>
    </View>
  );
}

function ReviewEntry({ review }: { review: DiaryReview }) {
  const { book } = review;
  const body = review.body?.trim();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => openBook(book.id, 'inicio')}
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
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, alignItems: 'center', borderRadius: Radius.md, paddingVertical: 12, paddingHorizontal: 4 },
  statValue: { fontFamily: Fonts.sansBold, fontSize: 28, lineHeight: 34, marginTop: 4, textAlign: 'center' },
  statLabel: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 18, marginTop: 4, textAlign: 'center' },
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
