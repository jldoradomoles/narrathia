import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useBook, type BookDetail, type Review } from '@/api/books';
import { useMyReview, useSaveReading } from '@/api/reading';
import { useBookEntry, type UserBook } from '@/api/userBooks';
import { DateField } from '@/components/DateField';
import { Icon, type IconName } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Card, ScreenHeader, SectionBanner } from '@/components/ui';
import { isoDayOf } from '@/lib/dates';
import { formatCount } from '@/lib/format';
import { RATING_LEVELS } from '@/lib/ratingLevels';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

const LINE = 28;
const REVIEW_LINES = 6;

export default function ReadingLogScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const library = useBookEntry(id);
  const mine = useMyReview(id);

  const header = <ScreenHeader title="Registro de lectura" icon="edit" />;

  if (book.state === 'error' || library.loadFailed || mine.failed) {
    return (
      <Screen header={header} scroll={false}>
        <View style={styles.center}>
          <Text style={styles.centerTitle}>No se pudo cargar el registro</Text>
          <Text style={styles.centerText}>Comprueba tu conexión e inténtalo de nuevo.</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              book.reload();
              library.refresh();
              mine.reload();
            }}
            hitSlop={8}
          >
            <Text style={styles.retryText}>Reintentar</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  if (book.state !== 'ready' || library.entry === undefined || mine.review === undefined) {
    return (
      <Screen header={header} scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen header={header}>
      <ReadingForm book={book.data} entry={library.entry} review={mine.review} />
    </Screen>
  );
}

/**
 * Leaves the form for the screen that opened it: the reading logs list when it came from there,
 * the book page otherwise. dismissTo goes back to it when it is in the history, in its place otherwise
 * (router.back() could land on the Biblioteca list, the stack's initial route).
 */
function close(bookId: string, from?: string) {
  router.dismissTo(from === 'registros' ? '/biblioteca/registros' : `/biblioteca/${bookId}`);
}

function ReadingForm({ book, entry, review }: { book: BookDetail; entry: UserBook | null; review: Review | null }) {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { save, saving } = useSaveReading(book.id);
  const [startDate, setStartDate] = useState(isoDayOf(entry?.startDate));
  const [endDate, setEndDate] = useState(isoDayOf(entry?.endDate));
  const [body, setBody] = useState(review?.body ?? '');
  const [rating, setRating] = useState<number | null>(review?.rating ?? null);
  const [error, setError] = useState<string | null>(null);

  const onSave = async () => {
    if (startDate && endDate && endDate < startDate) {
      setError('La fecha de fin no puede ser anterior a la de inicio.');
      return;
    }
    if (body.trim() && rating === null) {
      setError('Elige tu valoración para guardar la reseña.');
      return;
    }
    setError(null);
    try {
      await save({ startDate, endDate, body, rating }, entry, review);
      close(book.id, from);
    } catch {
      setError('No se pudo guardar el registro. Inténtalo de nuevo.');
    }
  };

  return (
    <View style={styles.pad}>
      <Card>
        <SectionBanner icon="book" title="Datos del libro" />
        <Row icon="book" label="Título del libro:">
          <ReadOnly value={book.title} />
        </Row>
        <Row icon="user" label="Autor/a:">
          <ReadOnly value={book.author} />
        </Row>
        {book.genres.length > 0 ? (
          <Row icon="bookmark" label="Género:">
            <ReadOnly value={book.genres.map((g) => g.name).join(', ')} />
          </Row>
        ) : null}
        {book.pageCount ? (
          <Row icon="fileText" label="N.º de páginas:">
            <ReadOnly value={formatCount(book.pageCount)} />
          </Row>
        ) : null}
        <View style={styles.dashed} />
        <Row icon="calendar" label="Fecha de inicio:">
          <DateField label="Fecha de inicio" value={startDate} onChange={setStartDate} />
        </Row>
        <Row icon="calendar" label="Fecha de fin:">
          <DateField label="Fecha de fin" value={endDate} onChange={setEndDate} />
        </Row>
        <Text style={styles.hint}>
          {endDate ? 'Se guardará como leído.' : 'Sin fecha de fin, se guardará como «Leyendo».'}
        </Text>
      </Card>

      <Card style={styles.block}>
        <SectionBanner icon="edit" title="Reseña personal" />
        <View style={styles.paper}>
          {Array.from({ length: REVIEW_LINES }, (_, i) => (
            <View key={i} pointerEvents="none" style={[styles.paperLine, { top: LINE * (i + 1) }]} />
          ))}
          <TextInput
            accessibilityLabel="Reseña personal"
            value={body}
            onChangeText={setBody}
            multiline
            style={styles.paperInput}
            textAlignVertical="top"
          />
        </View>
      </Card>

      <Card style={styles.block}>
        <SectionBanner icon="star" title="Mi valoración" />
        <Text style={styles.question}>¿Qué te ha parecido esta historia?</Text>
        <View accessibilityRole="radiogroup" style={styles.levels}>
          {RATING_LEVELS.map((level) => {
            const selected = rating === level.rating;
            return (
              <Pressable
                key={level.rating}
                accessibilityRole="radio"
                accessibilityLabel={`${level.label}, ${level.rating} de 5`}
                accessibilityState={{ selected }}
                onPress={() => setRating(selected ? null : level.rating)}
                style={({ pressed }) => [styles.level, pressed && { opacity: 0.85 }]}
              >
                <View
                  style={[
                    styles.medal,
                    { backgroundColor: level.color },
                    selected && styles.medalSelected,
                  ]}
                >
                  <Icon name="star" size={22} color={Colors.white} filled />
                  <Text style={styles.medalNumber}>{level.rating}</Text>
                </View>
                <View style={[styles.ribbon, { backgroundColor: level.color }]}>
                  <Text style={styles.ribbonText} numberOfLines={2}>
                    {level.label}
                  </Text>
                </View>
                <View style={styles.levelStars}>
                  {Array.from({ length: level.rating }, (_, i) => (
                    <Icon key={i} name="star" size={9} color={level.color} filled />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancelar"
          onPress={() => close(book.id, from)}
          disabled={saving}
          style={({ pressed }) => [styles.cancel, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.cancelText}>Cancelar</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Guardar registro"
          accessibilityState={{ busy: saving, disabled: saving }}
          onPress={onSave}
          disabled={saving}
          style={({ pressed }) => [styles.save, (pressed || saving) && { opacity: 0.9 }]}
        >
          {saving ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Icon name="check" size={18} color={Colors.white} strokeWidth={2.4} />
          )}
          <Text style={styles.saveText}>Guardar registro</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Row({ icon, label, children }: { icon: IconName; label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <Icon name={icon} size={14} color={Colors.primary} />
      </View>
      <Text style={styles.rowLabel}>{label}</Text>
      {children}
    </View>
  );
}

/** A catalogue fact: shaped like a field, but not editable. */
function ReadOnly({ value }: { value: string }) {
  return (
    <View style={styles.readOnly}>
      <Text style={styles.readOnlyText} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, gap: 8 },
  centerTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 20, color: Colors.primary, textAlign: 'center' },
  centerText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted, textAlign: 'center' },
  retryText: { marginTop: 8, fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  block: { marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 10 },
  rowIcon: {
    width: 28,
    height: 28,
    marginTop: 6,
    borderRadius: 14,
    backgroundColor: Colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { width: 100, marginTop: 11, fontFamily: Fonts.sansSemiBold, fontSize: 12.5, color: Colors.text },
  readOnly: {
    flex: 1,
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    backgroundColor: Colors.chip,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  readOnlyText: { fontFamily: Fonts.sans, fontSize: 13.5, color: Colors.textBody },
  dashed: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: Colors.divider, marginTop: 2, marginBottom: 12 },
  hint: { fontFamily: Fonts.sansItalic, fontSize: 11.5, color: Colors.textMuted, marginLeft: 36 },
  paper: { minHeight: LINE * REVIEW_LINES + 8 },
  paperLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: Colors.divider },
  paperInput: {
    minHeight: LINE * REVIEW_LINES + 8,
    paddingTop: 6,
    paddingHorizontal: 2,
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: LINE,
    color: Colors.text,
  },
  question: {
    fontFamily: Fonts.serifSemiBold,
    fontSize: 15,
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: 12,
  },
  levels: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  level: { flex: 1, alignItems: 'center', gap: 4 },
  medal: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: Colors.card,
    boxShadow: Shadows.card,
  },
  medalSelected: { borderColor: Colors.primary, transform: [{ scale: 1.1 }] },
  medalNumber: {
    position: 'absolute',
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    color: Colors.primary,
  },
  ribbon: { alignSelf: 'stretch', minHeight: 30, borderRadius: Radius.sm, paddingHorizontal: 2, justifyContent: 'center' },
  ribbonText: { fontFamily: Fonts.sansSemiBold, fontSize: 10, lineHeight: 12, color: Colors.white, textAlign: 'center' },
  levelStars: { flexDirection: 'row', gap: 1, minHeight: 10 },
  error: { marginTop: 12, fontFamily: Fonts.sansMedium, fontSize: 13, color: Colors.primary, textAlign: 'center' },
  actions: { marginTop: 16, flexDirection: 'row', gap: 12 },
  cancel: {
    flex: 1,
    height: 50,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.chipBorderStrong,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: Shadows.card,
  },
  cancelText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  save: {
    flex: 1.5,
    height: 50,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: Shadows.raised,
  },
  saveText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.white },
});
