import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { coverColors, newBookSeed, ratingOf, useBookPages, useBooks, type BookPage, type BookSummary } from '@/api/books';
import type { ApiResult } from '@/api/client';
import { useGenres } from '@/api/genres';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { BackButton, Chip, CircleButton, Cover, SectionTitle, Stars, Tag } from '@/components/ui';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

const SECTION_SIZE = 10;

export default function DescubrirScreen() {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState<string | undefined>(undefined);
  const [allGenres, setAllGenres] = useState(false);
  const [seed] = useState(newBookSeed);

  const genres = useGenres();
  // The most reviewed books; while there are no reviews, a few at random.
  // «Más» adds the next ones; the seed keeps the random order the same from one page to the next.
  const featured = useBookPages({ sort: 'popular', seed, genre, limit: SECTION_SIZE });
  const manga = useBookPages({ genre: 'manga', sort: 'recent', limit: SECTION_SIZE });

  const genreChips = (list: { slug: string; name: string }[]) =>
    list.map((g) => (
      <Chip
        key={g.slug}
        label={g.name}
        tone="soft"
        active={g.slug === genre}
        onPress={() => setGenre((current) => (current === g.slug ? undefined : g.slug))}
      />
    ));

  const onChangeText = (value: string) => {
    setText(value);
    if (value.trim() === '') setSearch('');
  };

  return (
    <Screen
      header={
        <View style={styles.header}>
          <BackButton />
          <Icon name="search" size={22} color={Colors.primary} strokeWidth={1.7} />
          <Text accessibilityRole="header" style={styles.title}>
            Descubrir
          </Text>
          <CircleButton icon="sliders" label="Filtros" />
        </View>
      }
    >
      <View style={styles.searchWrap}>
        <View style={styles.search}>
          <Icon name="search" size={20} color="#C09098" />
          <TextInput
            placeholder="¿Qué quieres leer hoy?"
            placeholderTextColor="#C09098"
            style={styles.searchInput}
            returnKeyType="search"
            value={text}
            onChangeText={onChangeText}
            onSubmitEditing={() => setSearch(text.trim())}
          />
          <View style={styles.searchDivider} />
          <Icon name="funnel" size={17} color={Colors.primary} />
        </View>
      </View>

      <View style={styles.addWrap}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dar de alta un libro"
          onPress={() => router.push('/inicio/nuevo-libro')}
          style={({ pressed }) => [styles.add, pressed && { opacity: 0.85 }]}
        >
          <View style={styles.addIcon}>
            <Icon name="barcode" size={18} color={Colors.primary} />
          </View>
          <View style={styles.addBody}>
            <Text style={styles.addTitle}>¿Falta algún libro?</Text>
            <Text style={styles.addText}>Dalo de alta escaneando su código de barras o a mano</Text>
          </View>
          <Icon name="plus" size={18} color={Colors.primary} />
        </Pressable>
      </View>

      {search ? (
        <SearchResults query={search} />
      ) : (
        <>
          <SectionTitle
            title="Géneros populares"
            action={allGenres ? 'Ver menos' : 'Ver todos'}
            onAction={() => setAllGenres((all) => !all)}
          />
          {genres.state === 'ready' ? (
            allGenres ? (
              <View testID="all-genres" style={styles.genreGrid}>
                {genreChips(genres.data)}
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
                {genreChips(genres.data)}
              </ScrollView>
            )
          ) : (
            <SectionState result={genres} errorText="No se pudieron cargar los géneros" />
          )}

          <SectionTitle
            title="Destacados esta semana"
            action={featured.hasMore ? 'Más' : undefined}
            onAction={featured.loadMore}
          />
          <BookSection result={featured} empty="Todavía no hay libros de este género">
            {(books) => (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[styles.hRow, styles.cards]}
              >
                {books.map((book) => (
                  <FeaturedCard key={book.id} book={book} />
                ))}
                {featured.loadingMore ? <MoreLoading /> : null}
              </ScrollView>
            )}
          </BookSection>
          {featured.moreFailed ? <Text style={styles.stateText}>No se pudieron cargar más libros</Text> : null}

          <SectionTitle
            title="Novedades en manga"
            action={manga.hasMore ? 'Más' : undefined}
            onAction={manga.loadMore}
          />
          <BookSection result={manga} empty="Aún no hay libros en esta sección">
            {(books) => (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
                {books.map((book) => (
                  <RowCard key={book.id} book={book} style={styles.mangaCard} />
                ))}
                {manga.loadingMore ? <MoreLoading /> : null}
              </ScrollView>
            )}
          </BookSection>
          {manga.moreFailed ? <Text style={styles.stateText}>No se pudieron cargar más libros</Text> : null}
        </>
      )}
    </Screen>
  );
}

function SearchResults({ query }: { query: string }) {
  const results = useBooks({ q: query, limit: 30 });
  return (
    <>
      <SectionTitle title="Resultados" />
      <BookSection result={results} empty="No hemos encontrado libros">
        {(books) => (
          <View style={styles.results}>
            {books.map((book) => (
              <RowCard key={book.id} book={book} />
            ))}
          </View>
        )}
      </BookSection>
    </>
  );
}

type Loaded<T> = ApiResult<T> & { reload: () => void };

/** A section of books: its loading, error and empty states, or the books themselves. */
function BookSection({
  result,
  empty,
  children,
}: {
  result: Loaded<BookPage>;
  empty: string;
  children: (books: BookSummary[]) => ReactNode;
}) {
  if (result.state !== 'ready') {
    return <SectionState result={result} errorText="No se pudieron cargar los libros" />;
  }
  if (result.data.items.length === 0) return <Text style={styles.stateText}>{empty}</Text>;
  return <>{children(result.data.items)}</>;
}

function SectionState({ result, errorText }: { result: Loaded<unknown>; errorText: string }) {
  if (result.state === 'loading') {
    return (
      <View style={styles.state}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }
  return (
    <View style={styles.state}>
      <Text style={styles.stateText}>{errorText}</Text>
      <Pressable accessibilityRole="button" onPress={result.reload} hitSlop={8}>
        <Text style={styles.retry}>Reintentar</Text>
      </Pressable>
    </View>
  );
}

/** The spinner at the end of a row while «Más» loads the next books. */
function MoreLoading() {
  return (
    <View style={styles.moreLoading}>
      <ActivityIndicator color={Colors.primary} />
    </View>
  );
}

const openBook = (id: string) => router.push(`/biblioteca/${id}`);

function FeaturedCard({ book }: { book: BookSummary }) {
  const rating = ratingOf(book.avgRating);
  return (
    <Pressable accessibilityRole="button" onPress={() => openBook(book.id)} style={styles.bookCard}>
      <Cover colors={coverColors(book.id)} uri={book.coverUrl} height={100} radius={0} iconSize={34} />
      <View style={styles.bookBody}>
        <Text style={styles.bookTitle}>{book.title}</Text>
        <Text style={styles.bookAuthor}>{book.author}</Text>
        {rating ? (
          <View style={styles.bookStars}>
            <Stars value={rating} size={11} gap={2} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function RowCard({ book, style }: { book: BookSummary; style?: object }) {
  const genre = book.genres[0];
  return (
    <Pressable accessibilityRole="button" onPress={() => openBook(book.id)} style={[styles.rowCard, style]}>
      <Cover
        colors={coverColors(book.id)}
        uri={book.coverUrl}
        width={70}
        height={92}
        radius={0}
        icon={book.type === 'book' ? 'book' : 'comic'}
        iconSize={28}
      />
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{book.title}</Text>
        <Text numberOfLines={1} style={styles.rowAuthor}>
          {book.author}
        </Text>
        {genre ? (
          <View style={styles.rowTag}>
            <Tag label={genre.name} small />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  addWrap: { paddingHorizontal: 16, paddingBottom: 6 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 11,
    boxShadow: Shadows.card,
  },
  addIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBody: { flex: 1 },
  addTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.text },
  addText: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  header: { height: 52, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontFamily: Fonts.serifSemiBold, fontSize: 20, color: Colors.primary },
  searchWrap: { paddingHorizontal: 16, paddingBottom: 14 },
  search: {
    height: 50,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    boxShadow: Shadows.card,
  },
  searchInput: { flex: 1, fontFamily: Fonts.sans, fontSize: 15, color: Colors.text, paddingVertical: 0 },
  searchDivider: { width: 1, height: 24, backgroundColor: Colors.divider },
  hRow: { paddingHorizontal: 16, paddingBottom: 14, gap: 8 },
  genreGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, paddingBottom: 14, gap: 8 },
  cards: { gap: 12, paddingBottom: 16 },
  moreLoading: { width: 60, alignItems: 'center', justifyContent: 'center' },
  results: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
  state: { minHeight: 48, paddingHorizontal: 16, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stateText: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.textMuted, paddingHorizontal: 16, paddingBottom: 14 },
  retry: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.primary },
  bookCard: {
    width: 130,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden',
    boxShadow: Shadows.card,
  },
  bookBody: { padding: 10 },
  bookTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 11.5, lineHeight: 15, color: Colors.text, marginBottom: 3 },
  bookAuthor: { fontFamily: Fonts.sans, fontSize: 10.5, color: Colors.textMuted },
  bookStars: { marginTop: 6 },
  rowCard: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden',
    boxShadow: Shadows.card,
  },
  mangaCard: { width: 160 },
  rowBody: { flex: 1, padding: 10 },
  rowTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 11, color: Colors.text },
  rowAuthor: { fontFamily: Fonts.sans, fontSize: 10, color: Colors.textMuted, marginTop: 2 },
  rowTag: { marginTop: 6 },
});
