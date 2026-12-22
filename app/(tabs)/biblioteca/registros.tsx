import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { coverColors } from '@/api/books';
import { STATUS_LABELS, useLibrary, type UserBook } from '@/api/userBooks';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Cover, ScreenHeader, Stars } from '@/components/ui';
import { formatDay, isoDayOf } from '@/lib/dates';
import { RATING_LEVELS } from '@/lib/ratingLevels';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/** The reading dates of a log, as one line, or null when it has none. */
function datesOf(entry: UserBook): string | null {
  const start = isoDayOf(entry.startDate);
  const end = isoDayOf(entry.endDate);
  if (start && end) return `Del ${formatDay(start)} al ${formatDay(end)}`;
  if (start) return `Desde el ${formatDay(start)}`;
  if (end) return `Terminado el ${formatDay(end)}`;
  return null;
}

/** Every book the user has started (reading, finished or abandoned), with what they logged about it. */
export default function ReadingLogsScreen() {
  const library = useLibrary();
  useRefreshOnFocus(library.refresh);

  const header = <ScreenHeader title="Mis registros de lectura" icon="notebookQuill" />;

  if (library.state !== 'ready') {
    return (
      <Screen header={header} scroll={false}>
        <View style={styles.center}>
          {library.state === 'loading' ? (
            <ActivityIndicator color={Colors.primary} />
          ) : (
            <>
              <Text style={styles.centerTitle}>No se pudieron cargar tus registros</Text>
              <Pressable accessibilityRole="button" onPress={library.reload} hitSlop={8}>
                <Text style={styles.retryText}>Reintentar</Text>
              </Pressable>
            </>
          )}
        </View>
      </Screen>
    );
  }

  const logs = library.data.filter((e) => e.status !== 'want');

  return (
    <Screen header={header}>
      {logs.length ? (
        <View style={styles.list}>
          {logs.map((e) => (
            <LogRow key={e.id} entry={e} />
          ))}
        </View>
      ) : (
        <Text style={styles.empty}>Todavía no has registrado ninguna lectura.</Text>
      )}
    </Screen>
  );
}

function LogRow({ entry }: { entry: UserBook }) {
  const dates = datesOf(entry);
  const level = RATING_LEVELS.find((l) => l.rating === entry.review?.rating);
  const body = entry.review?.body?.trim();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push({ pathname: '/biblioteca/[id]/registro', params: { id: entry.book.id, from: 'registros' } })
      }
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
    >
      <Cover colors={coverColors(entry.book.id)} uri={entry.book.coverUrl ?? undefined} width={52} height={72} />
      <View style={styles.flex}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, styles.flex]}>{entry.book.title}</Text>
          <Text style={styles.status}>{STATUS_LABELS[entry.status]}</Text>
        </View>
        <Text style={styles.author}>{entry.book.author}</Text>
        {dates ? (
          <View style={styles.meta}>
            <Icon name="calendar" size={12} color={Colors.textFaint} />
            <Text style={styles.metaText}>{dates}</Text>
          </View>
        ) : null}
        {level ? (
          <View style={styles.meta}>
            <Stars value={level.rating} size={11} gap={2} />
            <Text style={[styles.level, { color: level.color }]}>{level.label}</Text>
          </View>
        ) : (
          <Text style={[styles.metaText, styles.noRating]}>Sin valoración</Text>
        )}
        {body ? (
          <Text style={styles.body} numberOfLines={2}>
            {body}
          </Text>
        ) : null}
      </View>
      <Icon name="chevronRight" size={16} color={Colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 12,
    boxShadow: Shadows.card,
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.text },
  status: { fontFamily: Fonts.sansMedium, fontSize: 11, color: Colors.primary, marginTop: 2 },
  author: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  metaText: { fontFamily: Fonts.sans, fontSize: 11.5, color: Colors.textFaint },
  noRating: { marginTop: 6 },
  level: { fontFamily: Fonts.sansMedium, fontSize: 11.5 },
  body: { fontFamily: Fonts.sans, fontSize: 12.5, lineHeight: 18, color: Colors.textBody, marginTop: 6 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32 },
  centerTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.text, textAlign: 'center' },
  retryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  empty: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: 32,
    paddingVertical: 40,
  },
});
