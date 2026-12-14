import type { ReactNode } from 'react';
import { ActivityIndicator, Image as RNImage, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import {
  coverColors,
  ratingOf,
  useBook,
  useBookReviews,
  type BookDetail,
  type Review,
} from '@/api/books';
import { useBookEntry, type ReadingStatus } from '@/api/userBooks';
import { Icon, type IconName } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Card, CircleButton, ScreenHeader, Stars } from '@/components/ui';
import { bookById, type SampleBook } from '@/data/sample';
import { avatarSource, isRemoteAvatar } from '@/lib/avatars';
import { compactCount, formatCount, formatRating } from '@/lib/format';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/** Everything the ficha shows about a book, whether it comes from the API or the sample data. */
type BookInfo = {
  id: string;
  title: string;
  author: string;
  genres: string[];
  cover: readonly [string, string, ...string[]];
  coverUrl: string | null;
  comic: boolean;
  rating: number | null;
  ratingCount: number;
  synopsis: string | null;
  pageCount: number | null;
  publishedYear: string | null;
  progress: { currentPage: number; pageCount: number; startedOn?: string } | null;
};

const RATER_AVATARS = 4;

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // The sample books (Biblioteca, Diario) keep their own data until those screens use the API.
  const sample = bookById(id);
  return sample ? <BookView book={fromSample(sample)} /> : <CatalogueBook id={id} />;
}

/** A catalogue book, loaded from the API. */
function CatalogueBook({ id }: { id: string }) {
  const book = useBook(id);
  if (book.state === 'ready') {
    return (
      <BookView
        book={fromApi(book.data)}
        community={<Community book={book.data} />}
        wishlist={<WishlistButton bookId={book.data.id} />}
      />
    );
  }
  if (book.state === 'error' && book.status === 404) return <BookView book={undefined} />;
  if (book.state === 'loading') {
    return (
      <Screen header={<Header />} scroll={false}>
        <View style={styles.missing}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      </Screen>
    );
  }
  return (
    <Screen header={<Header />} scroll={false}>
      <View style={styles.missing}>
        <Text style={styles.missingTitle}>No se pudo cargar el libro</Text>
        <Text style={styles.missingText}>Comprueba tu conexión e inténtalo de nuevo.</Text>
        <Pressable accessibilityRole="button" onPress={book.reload} hitSlop={8} style={styles.retry}>
          <Text style={styles.retryText}>Reintentar</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

function fromApi(b: BookDetail): BookInfo {
  return {
    id: b.id,
    title: b.title,
    author: b.author,
    genres: b.genres.map((g) => g.name),
    cover: coverColors(b.id),
    coverUrl: b.coverUrl,
    comic: b.type !== 'book',
    rating: ratingOf(b.avgRating),
    ratingCount: b.ratingCount,
    synopsis: b.synopsis,
    pageCount: b.pageCount,
    publishedYear: b.publishedDate ? String(b.publishedDate).slice(0, 4) : null,
    progress: null,
  };
}

function fromSample(b: SampleBook): BookInfo {
  return {
    id: b.id,
    title: b.title,
    author: b.author,
    genres: [b.genre],
    cover: b.cover,
    coverUrl: null,
    comic: !!b.comic,
    rating: b.rating ?? null,
    ratingCount: b.reviewCount ?? 0,
    synopsis: b.synopsis ?? null,
    pageCount: b.pageCount ?? null,
    publishedYear: null,
    progress:
      b.pageCount && b.currentPage ? { currentPage: b.currentPage, pageCount: b.pageCount, startedOn: b.startedOn } : null,
  };
}

function Header({ book }: { book?: BookInfo }) {
  return (
    <ScreenHeader
      title="Ficha del libro"
      icon="book"
      right={
        book ? (
          <View style={styles.headerActions}>
            <CircleButton
              icon="share"
              label="Compartir"
              onPress={() => Share.share({ message: `${book.title}, de ${book.author}` })}
            />
            <CircleButton icon="heart" label="Añadir a favoritos" />
          </View>
        ) : undefined
      }
    />
  );
}

function BookView({
  book,
  community,
  wishlist,
}: {
  book: BookInfo | undefined;
  community?: ReactNode;
  /** The connected "Quiero leerlo" button; sample books get an inert one. */
  wishlist?: ReactNode;
}) {
  if (!book) {
    return (
      <Screen header={<Header />} scroll={false}>
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>No encontramos este libro</Text>
          <Text style={styles.missingText}>Puede que se haya eliminado de tu biblioteca.</Text>
        </View>
      </Screen>
    );
  }

  const progress = book.progress ? Math.round((book.progress.currentPage / book.progress.pageCount) * 100) : null;

  return (
    <Screen header={<Header book={book} />}>
      <View style={styles.pad}>
        <View style={styles.top}>
          <BookCover book={book} />
          <View style={styles.info}>
            <Text style={styles.title}>{book.title}</Text>
            <View style={styles.authorRow}>
              <View style={styles.factIcon}>
                <Icon name="user" size={14} color={Colors.primary} />
              </View>
              <Text style={styles.author}>{book.author}</Text>
            </View>
            <View style={styles.divider} />
            {book.genres.length > 0 ? <Fact icon={book.comic ? 'comic' : 'book'} text={book.genres.join(', ')} /> : null}
            {book.pageCount ? <Fact icon="fileText" text={`${formatCount(book.pageCount)} páginas`} /> : null}
            {book.publishedYear ? <Fact icon="calendar" text={`Publicado en ${book.publishedYear}`} /> : null}
          </View>
        </View>

        {book.synopsis ? (
          <Card style={styles.block}>
            <SectionBanner icon="book" title="Sinopsis" />
            <Text style={styles.synopsis}>{book.synopsis}</Text>
          </Card>
        ) : null}

        {progress !== null && book.progress ? (
          <Card style={styles.block}>
            <View style={styles.progressHead}>
              <Text style={styles.progressLabel}>Progreso de lectura</Text>
              <Text style={styles.progressValue}>{progress}%</Text>
            </View>
            <View
              style={styles.track}
              accessible
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: progress }}
            >
              <View style={[styles.fill, { width: `${progress}%` }]} />
            </View>
            <View style={styles.progressFoot}>
              <Text style={styles.progressSmall}>
                Página {book.progress.currentPage} de {book.progress.pageCount}
              </Text>
              {book.progress.startedOn ? (
                <Text style={styles.progressSmall}>Iniciado el {book.progress.startedOn}</Text>
              ) : null}
            </View>
          </Card>
        ) : null}

        {community ?? <RatingCard rating={book.rating} ratingCount={book.ratingCount} />}

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Registrar mi lectura"
            style={({ pressed }) => [styles.primary, pressed && { opacity: 0.9 }]}
          >
            <Icon name="book" size={18} color={Colors.white} />
            <Text style={styles.primaryText}>Registrar mi lectura</Text>
          </Pressable>
          {wishlist ?? (
            <View style={styles.secondaryColumn}>
              <SecondaryButton label="Quiero leerlo" />
            </View>
          )}
        </View>
      </View>
    </Screen>
  );
}

const STATUS_LABELS: Record<Exclude<ReadingStatus, 'want'>, string> = {
  reading: 'Leyendo',
  finished: 'Leído',
  abandoned: 'Abandonado',
};

/** Adds the book to the user's "want to read" list, or takes it out. */
function WishlistButton({ bookId }: { bookId: string }) {
  const { entry, busy, failed, add, remove } = useBookEntry(bookId);
  const loading = entry === undefined && !failed;

  let button: ReactNode;
  if (entry && entry.status !== 'want') {
    // Already being read or done: the button only reports it, so a press cannot lose that progress.
    button = <SecondaryButton label={STATUS_LABELS[entry.status]} icon="book" disabled />;
  } else if (entry) {
    button = <SecondaryButton label="En mi lista" filled busy={busy} onPress={() => remove(entry.id)} />;
  } else {
    button = <SecondaryButton label="Quiero leerlo" busy={busy || loading} onPress={add} />;
  }

  return (
    <View style={styles.secondaryColumn}>
      {button}
      {failed ? <Text style={styles.wishlistError}>No se pudo guardar. Inténtalo de nuevo.</Text> : null}
    </View>
  );
}

function SecondaryButton({
  label,
  icon = 'bookmark',
  filled = false,
  busy = false,
  disabled = false,
  onPress,
}: {
  label: string;
  icon?: IconName;
  filled?: boolean;
  busy?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy, selected: filled }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondary,
        filled && styles.secondaryFilled,
        (pressed || busy) && { opacity: 0.85 },
      ]}
    >
      <Icon name={icon} size={17} color={Colors.primary} filled={filled} />
      <Text style={styles.secondaryText}>{label}</Text>
    </Pressable>
  );
}

function BookCover({ book }: { book: BookInfo }) {
  if (book.coverUrl) {
    return (
      <RNImage
        source={{ uri: book.coverUrl }}
        resizeMode="cover"
        style={styles.cover}
        accessibilityLabel={`Portada de ${book.title}`}
      />
    );
  }
  return (
    // A drawn stand-in for the cover: it repeats the title and author, so screen readers skip it.
    <LinearGradient
      colors={book.cover}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.cover}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.coverFrame} />
      <Text style={styles.coverTitle} numberOfLines={4}>
        {book.title}
      </Text>
      <Text style={styles.coverAuthor} numberOfLines={2}>
        {book.author}
      </Text>
      <Icon name={book.comic ? 'comic' : 'book'} size={26} color="rgba(255,255,255,0.85)" strokeWidth={1.4} />
    </LinearGradient>
  );
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.fact}>
      <View style={styles.factIcon}>
        <Icon name={icon} size={14} color={Colors.primary} />
      </View>
      <Text style={styles.factText}>{text}</Text>
    </View>
  );
}

/** The ribbon that titles each card of the ficha. */
function SectionBanner({ icon, title }: { icon: IconName; title: string }) {
  return (
    <View style={styles.banner}>
      <Icon name={icon} size={15} color={Colors.white} />
      <Text style={styles.bannerText}>{title}</Text>
    </View>
  );
}

/** Rating and opinions of the Narrathia community, for a catalogue book. */
function Community({ book }: { book: BookDetail }) {
  const raters = useBookReviews(book.id, { limit: RATER_AVATARS });
  const opinions = useBookReviews(book.id, { limit: 1, withText: true });
  const latest = opinions.state === 'ready' ? opinions.data.items[0] : undefined;
  const ratingCount = book.ratingCount;

  return (
    <>
      <RatingCard
        rating={ratingOf(book.avgRating)}
        ratingCount={ratingCount}
        raters={raters.state === 'ready' ? raters.data.items : []}
      />
      <Card style={styles.block}>
        <SectionBanner icon="users" title="Opiniones de la comunidad" />
        {opinions.state === 'loading' ? (
          <ActivityIndicator color={Colors.primary} style={styles.cardState} />
        ) : opinions.state === 'error' ? (
          <View style={styles.cardStateRow}>
            <Text style={styles.muted}>No se pudieron cargar las opiniones</Text>
            <Pressable accessibilityRole="button" onPress={opinions.reload} hitSlop={8}>
              <Text style={styles.retryText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : latest ? (
          <>
            <Opinion review={latest} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Ver todas las opiniones (${formatCount(opinions.data.total)})`}
              style={({ pressed }) => [styles.allOpinions, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.allOpinionsText}>Ver todas las opiniones ({formatCount(opinions.data.total)})</Text>
              <Icon name="chevronRight" size={16} color={Colors.primary} />
            </Pressable>
          </>
        ) : (
          <Text style={[styles.muted, styles.cardState]}>
            Todavía no hay opiniones. ¡Sé la primera persona en opinar!
          </Text>
        )}
      </Card>
    </>
  );
}

function RatingCard({ rating, ratingCount, raters = [] }: { rating: number | null; ratingCount: number; raters?: Review[] }) {
  const others = ratingCount - raters.length;
  return (
    <Card style={styles.block}>
      <SectionBanner icon="star" title="Valoración en Narrathia" />
      {rating ? (
        <View style={styles.ratingBody}>
          <View style={styles.scoreRow}>
            <Text style={styles.score}>{formatRating(rating)}</Text>
            <Text style={styles.scoreMax}>/ 5</Text>
          </View>
          <Stars value={rating} size={16} />
          <Text style={styles.muted}>
            ({formatCount(ratingCount)} {ratingCount === 1 ? 'valoración' : 'valoraciones'})
          </Text>
          {raters.length > 0 ? (
            <View style={styles.raters}>
              {raters.map((r) => (
                <Avatar key={r.id} user={r.user} size={36} />
              ))}
              {others > 0 ? (
                <View style={styles.moreRaters}>
                  <Text style={styles.moreRatersText}>+{compactCount(others)}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : (
        <Text style={[styles.muted, styles.cardState]}>Sin valoraciones todavía</Text>
      )}
    </Card>
  );
}

function Opinion({ review }: { review: Review }) {
  return (
    <View testID="latest-opinion" style={styles.opinion}>
      <Avatar user={review.user} size={48} />
      <View style={styles.opinionBody}>
        <View style={styles.opinionHead}>
          <Text style={styles.opinionName} numberOfLines={1}>
            {review.user.displayName}
          </Text>
          <Stars value={review.rating} size={12} gap={2} />
          <View style={styles.opinionMore}>
            <Icon name="more" size={18} color={Colors.textMuted} />
          </View>
        </View>
        <Text style={styles.opinionText}>{review.body}</Text>
      </View>
    </View>
  );
}

function Avatar({ user, size }: { user: Review['user']; size: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Image
        source={avatarSource(user.avatarUrl)}
        style={isRemoteAvatar(user.avatarUrl) ? styles.avatarFill : styles.avatarPreset}
        contentFit="cover"
        accessible
        accessibilityLabel={`Avatar de ${user.displayName}`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', gap: 10 },
  pad: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 },
  top: { flexDirection: 'row', gap: 16 },
  cover: {
    width: 128,
    height: 190,
    borderRadius: Radius.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 14,
    boxShadow: Shadows.card,
  },
  coverFrame: {
    ...StyleSheet.absoluteFill,
    margin: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  coverTitle: { fontFamily: Fonts.serifBold, fontSize: 17, lineHeight: 21, color: Colors.white, textAlign: 'center' },
  coverAuthor: { fontFamily: Fonts.sans, fontSize: 10.5, color: 'rgba(255,255,255,0.85)', textAlign: 'center' },
  info: { flex: 1, paddingTop: 2 },
  title: { fontFamily: Fonts.serifBold, fontSize: 22, lineHeight: 27, color: Colors.primary },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  author: { flex: 1, fontFamily: Fonts.sans, fontSize: 13.5, color: Colors.textSoft },
  divider: { height: 1, backgroundColor: Colors.divider, marginVertical: 10 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 7 },
  factIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  factText: { flex: 1, fontFamily: Fonts.sans, fontSize: 13, color: Colors.textBody },
  block: { marginTop: 14 },
  banner: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 10,
    boxShadow: Shadows.raised,
  },
  bannerText: { fontFamily: Fonts.serifSemiBold, fontSize: 15, color: Colors.white },
  synopsis: { fontFamily: Fonts.sans, fontSize: 13.5, lineHeight: 21, color: Colors.textBody },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  progressLabel: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.text },
  progressValue: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.primary },
  track: { height: 6, borderRadius: 3, backgroundColor: Colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: Colors.primary },
  progressFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  progressSmall: { fontFamily: Fonts.sans, fontSize: 11, color: Colors.textFaint },
  ratingBody: { alignItems: 'center', gap: 6 },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  score: { fontFamily: Fonts.serifBold, fontSize: 40, lineHeight: 46, color: Colors.primary },
  scoreMax: { fontFamily: Fonts.serifSemiBold, fontSize: 20, color: Colors.primary },
  muted: { fontFamily: Fonts.sans, fontSize: 12.5, color: Colors.textMuted },
  raters: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  moreRaters: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.chipBorderStrong,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreRatersText: { fontFamily: Fonts.sansSemiBold, fontSize: 12, color: Colors.primary },
  avatar: { overflow: 'hidden', backgroundColor: Colors.chip, borderWidth: 1, borderColor: Colors.cardBorder },
  avatarFill: { width: '100%', height: '100%' },
  avatarPreset: { position: 'absolute', width: '104%', height: '104%', left: '-1%', top: '-2%' },
  opinion: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  opinionBody: { flex: 1 },
  opinionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  opinionName: { flexShrink: 1, fontFamily: Fonts.serifSemiBold, fontSize: 15, color: Colors.primary },
  opinionMore: { marginLeft: 'auto' },
  opinionText: { marginTop: 4, fontFamily: Fonts.sans, fontSize: 13, lineHeight: 19, color: Colors.textBody },
  allOpinions: {
    marginTop: 12,
    height: 40,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.chipBorderStrong,
    backgroundColor: Colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  allOpinionsText: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.primary },
  cardState: { alignSelf: 'center', marginVertical: 6 },
  cardStateRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actions: { marginTop: 18, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  primary: {
    flex: 1.3,
    height: 50,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: Shadows.raised,
  },
  primaryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.white },
  // No flex here: the button sits in secondaryColumn, which takes the width.
  secondary: {
    height: 50,
    borderRadius: Radius.pill,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.chipBorderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: Shadows.card,
  },
  secondaryFilled: { backgroundColor: Colors.chip, borderColor: Colors.primary },
  secondaryColumn: { flex: 1 },
  secondaryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  wishlistError: { marginTop: 6, fontFamily: Fonts.sans, fontSize: 11, color: Colors.primary, textAlign: 'center' },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, gap: 8 },
  missingTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 20, color: Colors.primary, textAlign: 'center' },
  missingText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted, textAlign: 'center' },
  retry: { marginTop: 8 },
  retryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
});
