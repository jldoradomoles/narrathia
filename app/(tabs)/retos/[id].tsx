import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useChallenge, useChallengeBooks, useDeleteChallenge, type BoardChallenge, type ChallengeBook } from '@/api/challenges';
import { ApiError } from '@/api/client';
import { useLibrary } from '@/api/userBooks';
import { ChallengeArt } from '@/components/art/ChallengeArt';
import { ChallengeProgress, RewardCoin } from '@/components/ChallengeBoard';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Cover, ScreenHeader } from '@/components/ui';
import { isoDayOf } from '@/lib/dates';
import { confirmAction } from '@/lib/confirm';
import { currentMonthKey, formatShortDay } from '@/lib/diaryMonth';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/** How the progress of each kind of challenge is counted. */
const HOW_IT_COUNTS: Record<string, string> = {
  new_genre: 'Cuenta cada libro que terminas de un género que no habías leído antes.',
  genre_books: 'Cuenta cada libro que terminas de esos géneros.',
  books_count: 'Cuenta cada libro que marcas como leído.',
  pages_count: 'Suma las páginas de los libros que has leído.',
  genre_variety: 'Cuenta los géneros distintos de los libros que has leído.',
  reviews_count: 'Cuenta cada reseña que escribes.',
  club_books: 'Cuenta cada libro que terminas y que se ha leído en alguno de tus clubs.',
  club_posts: 'Cuenta cada mensaje que escribes en el muro de tus clubs.',
  manual: 'Elige entre tus libros leídos los que cumplen el reto.',
};

/** One challenge of the Retos tab: what it asks, the reader's progress and, if manual, the books that count. */
export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const challenge = useChallenge(id);

  return (
    <Screen header={<ScreenHeader title="Reto" />}>
      {challenge.state === 'loading' ? (
        <ActivityIndicator color={Colors.primary} style={styles.status} accessibilityLabel="Cargando el reto" />
      ) : challenge.state === 'error' ? (
        <View style={styles.status}>
          <Text style={styles.statusText}>
            {challenge.status === 404 ? 'Este reto ya no existe' : 'No se pudo cargar el reto'}
          </Text>
          {challenge.status === 404 ? null : (
            <Pressable accessibilityRole="button" onPress={challenge.reload} hitSlop={8}>
              <Text style={styles.retryText}>Reintentar</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View style={styles.pad}>
          <Summary item={challenge.data.item} />
          {challenge.data.item.manual ? (
            <ManualBooks item={challenge.data.item} books={challenge.data.books} onChange={challenge.refresh} />
          ) : null}
          {challenge.data.item.isMine ? <DeleteChallenge id={challenge.data.item.id} /> : null}
        </View>
      )}
    </Screen>
  );
}

function Summary({ item }: { item: BoardChallenge }) {
  const done = item.status === 'completed';
  return (
    <View style={styles.card}>
      {item.isMonthly ? (
        <View style={styles.monthly}>
          <Text style={styles.monthlyText}>Reto mensual</Text>
        </View>
      ) : null}
      <ChallengeArt art={item.art} imageUrl={item.imageUrl} size={104} />
      <Text accessibilityRole="header" style={styles.title}>
        {item.title}
      </Text>
      {item.description ? <Text style={styles.description}>{item.description}</Text> : null}
      <View style={styles.rewardRow}>
        <RewardCoin reward={item.reward} tier={item.tier} />
        <Text style={styles.rewardLabel}>{item.reward === 1 ? 'Narra' : 'Narras'} al completarlo</Text>
      </View>
      <View style={styles.progress}>
        <ChallengeProgress challenge={item} />
      </View>
      {done ? (
        <View style={styles.done}>
          <Icon name="check" size={16} color={Colors.primary} strokeWidth={2.4} />
          <Text style={styles.doneText}>
            {item.isMonthly ? '¡Completado este mes!' : '¡Reto completado!'}
          </Text>
        </View>
      ) : null}
      {item.createdBy ? <Text style={styles.creator}>{`Creado por ${item.createdBy.displayName}`}</Text> : null}
      {item.genreNames?.length ? <Text style={styles.hint}>{`Géneros: ${item.genreNames.join(', ')}`}</Text> : null}
      <Text style={styles.hint}>{HOW_IT_COUNTS[item.type] ?? ''}</Text>
      {item.endsOn ? <Text style={styles.hint}>{`Cuenta lo que leas hasta el ${formatShortDay(item.endsOn)}`}</Text> : null}
      {item.isMonthly ? <Text style={styles.hint}>Se renueva cada mes: cuenta lo que lees este mes.</Text> : null}
    </View>
  );
}

/** «Borrar reto», for the creator of a community challenge, after asking. */
function DeleteChallenge({ id }: { id: string }) {
  const { remove, deleting } = useDeleteChallenge(id);
  const [error, setError] = useState<string | null>(null);

  const onPress = async () => {
    const sure = await confirmAction({ title: '¿Borrar este reto?', confirmText: 'Borrar', cancelText: 'Cancelar' });
    if (!sure) return;
    setError(null);
    try {
      await remove();
      router.back();
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 409
          ? 'Alguien ya lo ha completado, así que no se puede borrar.'
          : 'No se pudo borrar el reto. Inténtalo de nuevo.',
      );
    }
  };

  return (
    <View style={styles.section}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        accessibilityRole="button"
        disabled={deleting}
        onPress={() => void onPress()}
        style={({ pressed }) => [styles.delete, pressed && styles.pressed]}
      >
        <Icon name="trash" size={17} color={Colors.primary} />
        <Text style={styles.deleteText}>{deleting ? 'Borrando…' : 'Borrar reto'}</Text>
      </Pressable>
    </View>
  );
}

function ManualBooks({ item, books, onChange }: { item: BoardChallenge; books: ChallengeBook[]; onChange: () => void }) {
  const { add, remove, busy } = useChallengeBooks(item.id);
  const [picking, setPicking] = useState(false);
  const [failed, setFailed] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setFailed(false);
    try {
      await action();
      setPicking(false);
      onChange();
    } catch {
      setFailed(true);
    }
  };

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        Tus libros para este reto
      </Text>
      {books.length === 0 ? <Text style={styles.statusText}>Aún no has elegido ningún libro</Text> : null}
      {books.map((b) => (
        <View key={b.id} style={styles.bookRow}>
          <Cover colors={[Colors.primary, Colors.primaryLight]} width={40} height={58} uri={b.coverUrl} iconSize={16} />
          <View style={styles.bookBody}>
            <Text numberOfLines={2} style={styles.bookTitle}>
              {b.title}
            </Text>
            <Text numberOfLines={1} style={styles.bookAuthor}>
              {b.author}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Quitar ${b.title} del reto`}
            disabled={busy}
            onPress={() => run(() => remove(b.id))}
            hitSlop={8}
          >
            <Icon name="x" size={18} color={Colors.textMuted} strokeWidth={2} />
          </Pressable>
        </View>
      ))}
      {failed ? <Text style={styles.error}>No se pudo guardar. Inténtalo de nuevo.</Text> : null}
      {picking ? (
        <BookPicker
          monthly={item.isMonthly}
          exclude={books.map((b) => b.id)}
          busy={busy}
          onPick={(bookId) => run(() => add(bookId))}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => setPicking(true)}
          style={({ pressed }) => [styles.pick, pressed && styles.pressed]}
        >
          <Icon name="plus" size={18} color={Colors.white} />
          <Text style={styles.pickText}>Elegir libro</Text>
        </Pressable>
      )}
    </View>
  );
}

/** The reader's finished books (this month's, for a monthly challenge) that are not in the challenge yet. */
function BookPicker({
  monthly,
  exclude,
  busy,
  onPick,
}: {
  monthly: boolean;
  exclude: string[];
  busy: boolean;
  onPick: (bookId: string) => void;
}) {
  const library = useLibrary();
  if (library.state === 'loading') return <ActivityIndicator color={Colors.primary} style={styles.status} />;
  if (library.state === 'error') {
    return (
      <View style={styles.status}>
        <Text style={styles.statusText}>No se pudo cargar tu biblioteca</Text>
        <Pressable accessibilityRole="button" onPress={library.reload} hitSlop={8}>
          <Text style={styles.retryText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }
  const month = currentMonthKey();
  const candidates = library.data.filter(
    (ub) =>
      ub.status === 'finished' &&
      !exclude.includes(ub.book.id) &&
      (!monthly || (isoDayOf(ub.endDate) ?? '').startsWith(`${month}-`)),
  );
  if (candidates.length === 0) {
    return (
      <Text style={[styles.statusText, styles.status]}>
        {monthly ? 'No tienes más libros leídos este mes' : 'No tienes más libros leídos'}
      </Text>
    );
  }
  return (
    <View style={styles.picker}>
      <Text style={styles.pickerTitle}>¿Qué libro cumple el reto?</Text>
      {candidates.map((ub) => (
        <Pressable
          key={ub.id}
          accessibilityRole="button"
          disabled={busy}
          onPress={() => onPick(ub.book.id)}
          style={({ pressed }) => [styles.bookRow, pressed && styles.pressed]}
        >
          <Cover colors={[Colors.primary, Colors.primaryLight]} width={34} height={50} uri={ub.book.coverUrl} iconSize={14} />
          <View style={styles.bookBody}>
            <Text numberOfLines={2} style={styles.bookTitle}>
              {ub.book.title ?? ''}
            </Text>
            {ub.book.author ? (
              <Text numberOfLines={1} style={styles.bookAuthor}>
                {ub.book.author}
              </Text>
            ) : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 20, paddingTop: 12 },
  card: {
    alignItems: 'center',
    padding: 20,
    paddingTop: 24,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.goldLight,
    boxShadow: Shadows.card,
    gap: 8,
  },
  monthly: {
    position: 'absolute',
    top: -10,
    left: 14,
    backgroundColor: Colors.primary,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 3,
    transform: [{ rotate: '-4deg' }],
    boxShadow: Shadows.raised,
  },
  monthlyText: { fontFamily: Fonts.serifSemiBold, fontSize: 12, color: Colors.white },
  title: { fontFamily: Fonts.serifBold, fontSize: 24, color: Colors.primary, textAlign: 'center' },
  description: { fontFamily: Fonts.sans, fontSize: 15, lineHeight: 21, color: Colors.textBody, textAlign: 'center' },
  rewardRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  rewardLabel: { fontFamily: Fonts.sansMedium, fontSize: 14, color: Colors.textSecondary },
  progress: { alignSelf: 'stretch' },
  done: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  doneText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.primary },
  creator: { fontFamily: Fonts.sansMedium, fontSize: 14, color: Colors.textSecondary },
  delete: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  deleteText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.primary },
  hint: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 18, color: Colors.textMuted, textAlign: 'center' },
  section: { marginTop: 24, gap: 10 },
  sectionTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 20, color: Colors.primary },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  bookBody: { flex: 1, gap: 2 },
  bookTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 16, color: Colors.text },
  bookAuthor: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.textMuted },
  picker: { gap: 8, marginTop: 4 },
  pickerTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.textSecondary },
  pick: {
    marginTop: 8,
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
  pickText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.white },
  error: { fontFamily: Fonts.sansMedium, fontSize: 14, color: Colors.primary, textAlign: 'center' },
  status: { paddingVertical: 16, alignItems: 'center', gap: 6 },
  statusText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted, textAlign: 'center' },
  retryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  pressed: { opacity: 0.85 },
});
