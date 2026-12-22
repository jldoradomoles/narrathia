import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { coverColors } from '@/api/books';
import { useGenres } from '@/api/genres';
import { STATUS_LABELS, useLibrary, type UserBook } from '@/api/userBooks';
import { GenreArt } from '@/components/art/GenreArt';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Chip, Cover, ScreenHeader } from '@/components/ui';
import { booksOfGenre, libraryGenres, type LibraryGenre } from '@/lib/libraryGenres';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

const FILTERS = ['Géneros', 'Deseos lectores', 'En lectura', 'Leídos'] as const;
type Filter = (typeof FILTERS)[number];

const matches = (text: string, query: string) =>
  text.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es'));

type ListFilter = Exclude<Filter, 'Géneros'>;

/** Filters on the app side too: an older API ignores the status filter. */
function entriesFor(filter: ListFilter, entries: UserBook[]) {
  if (filter === 'Deseos lectores') return entries.filter((e) => e.status === 'want');
  if (filter === 'En lectura') return entries.filter((e) => e.status === 'reading');
  return entries.filter((e) => e.status === 'finished');
}

export default function BibliotecaScreen() {
  const [filter, setFilter] = useState<Filter>('Géneros');
  const [genre, setGenre] = useState<LibraryGenre | null>(null);
  const [query, setQuery] = useState('');
  const library = useLibrary();
  useRefreshOnFocus(library.refresh);
  // Only the names of the genres: without them the grid still shows, named after the slugs.
  const catalogue = useGenres();

  const chooseFilter = (f: Filter) => {
    setFilter(f);
    setGenre(null);
  };

  const content = () => {
    if (library.state === 'loading') return <ActivityIndicator color={Colors.primary} style={styles.loading} />;
    if (library.state === 'error') {
      return (
        <View style={styles.center}>
          <Text style={styles.centerTitle}>No se pudo cargar tu biblioteca</Text>
          <Pressable accessibilityRole="button" onPress={library.reload} hitSlop={8}>
            <Text style={styles.retryText}>Reintentar</Text>
          </Pressable>
        </View>
      );
    }
    const entries = library.data;
    if (filter !== 'Géneros') {
      return <LibraryList entries={entriesFor(filter, entries)} query={query} emptyText="Todavía no hay libros aquí." />;
    }
    if (genre) {
      return (
        <>
          <View style={styles.genreBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Todos los géneros"
              onPress={() => setGenre(null)}
              hitSlop={8}
              style={styles.genreBack}
            >
              <Icon name="chevronLeft" size={16} color={Colors.primary} />
              <Text style={styles.retryText}>Géneros</Text>
            </Pressable>
            <Text style={styles.genreTitle}>{genre.name}</Text>
          </View>
          <LibraryList
            entries={booksOfGenre(entries, genre.slug)}
            query={query}
            emptyText="No tienes libros de este género."
          />
        </>
      );
    }
    return (
      <GenreGrid
        genres={libraryGenres(entries, catalogue.state === 'ready' ? catalogue.data : undefined)}
        query={query}
        onSelect={setGenre}
      />
    );
  };

  return (
    <Screen
      header={
        // With a genre open, «Volver» goes back to the genres, as «Todos los géneros» does.
        <ScreenHeader title="Mi biblioteca" icon="bookshelf" onBack={genre ? () => setGenre(null) : undefined} />
      }
    >
      <View style={styles.searchWrap}>
        <View style={styles.search}>
          <Icon name="search" size={17} color={Colors.textFaint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar libro, autor o título en tu biblioteca..."
            placeholderTextColor={Colors.placeholder}
            style={styles.searchInput}
            returnKeyType="search"
            accessibilityLabel="Buscar en mi biblioteca"
          />
        </View>
      </View>

      <View style={styles.linkWrap}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mis registros de lectura"
          onPress={() => router.push('/biblioteca/registros')}
          style={({ pressed }) => [styles.logLink, pressed && { opacity: 0.85 }]}
        >
          <View style={styles.logIcon}>
            <Icon name="notebookQuill" size={16} color={Colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.bookTitle}>Mis registros de lectura</Text>
            <Text style={styles.bookAuthor}>
              «Consulta tus fechas, reseñas y valoraciones de lectura.»
            </Text>
          </View>
          <Icon name="chevronRight" size={16} color={Colors.textMuted} />
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {FILTERS.map((f) => (
          <Chip key={f} label={f} active={f === filter} onPress={() => chooseFilter(f)} />
        ))}
      </ScrollView>

      {content()}
    </Screen>
  );
}

/** One card per genre of the library, two per row; an odd last card keeps its half. */
function GenreGrid({
  genres: all,
  query,
  onSelect,
}: {
  genres: LibraryGenre[];
  query: string;
  onSelect: (genre: LibraryGenre) => void;
}) {
  if (!all.length) return <Empty text="Los géneros de tus libros aparecerán aquí." />;
  const genres = all.filter((g) => matches(g.name, query));
  if (!genres.length) return <Empty text="Ningún género coincide con tu búsqueda." />;

  const rows: LibraryGenre[][] = [];
  for (let i = 0; i < genres.length; i += 2) rows.push(genres.slice(i, i + 2));

  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0].slug} style={styles.row}>
          {row.map((g) => (
            <Pressable
              key={g.slug}
              accessibilityRole="button"
              accessibilityLabel={g.name}
              onPress={() => onSelect(g)}
              style={({ pressed }) => [styles.card, styles.flex, pressed && { opacity: 0.85 }]}
            >
              <GenreArt genre={g.slug} />
              <View style={styles.genreFooter}>
                <Icon name="book" size={13} color={Colors.primary} />
                <Text style={styles.genreLabel}>{g.name}</Text>
              </View>
            </Pressable>
          ))}
          {row.length === 1 ? <View style={styles.flex} /> : null}
        </View>
      ))}
    </View>
  );
}

function LibraryList({ entries: all, query, emptyText }: { entries: UserBook[]; query: string; emptyText: string }) {
  const entries = all.filter((e) => matches(`${e.book.title ?? ''} ${e.book.author ?? ''}`, query));
  if (!entries.length) return <Empty text={emptyText} />;
  return (
    <View style={styles.list}>
      {entries.map((e) => (
        <Pressable
          key={e.id}
          accessibilityRole="button"
          onPress={() => router.push(`/biblioteca/${e.book.id}`)}
          style={({ pressed }) => [styles.bookRow, pressed && { opacity: 0.85 }]}
        >
          <Cover colors={coverColors(e.book.id)} uri={e.book.coverUrl ?? undefined} width={48} height={66} />
          <View style={styles.flex}>
            <Text style={styles.bookTitle}>{e.book.title}</Text>
            <Text style={styles.bookAuthor}>{e.book.author}</Text>
            <Text style={styles.status}>{STATUS_LABELS[e.status]}</Text>
          </View>
          <Icon name="chevronRight" size={16} color={Colors.textMuted} />
        </Pressable>
      ))}
    </View>
  );
}

function Empty({ text }: { text: string }) {
  return <Text style={styles.empty}>{text}</Text>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  searchWrap: { paddingHorizontal: 16, paddingBottom: 10 },
  search: {
    height: 44,
    borderRadius: Radius.pill,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    boxShadow: Shadows.card,
  },
  searchInput: { flex: 1, fontFamily: Fonts.sans, fontSize: 14, color: Colors.text, paddingVertical: 0 },
  chips: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  grid: { paddingHorizontal: 16, gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  card: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
  },
  genreFooter: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 9 },
  genreLabel: { flexShrink: 1, fontFamily: Fonts.sansMedium, fontSize: 11.5, lineHeight: 15, color: Colors.text },
  genreBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  genreBack: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  genreTitle: { flex: 1, fontFamily: Fonts.serifBold, fontSize: 17, color: Colors.text, textAlign: 'right' },
  list: { paddingHorizontal: 16, gap: 10 },
  bookRow: {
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
  bookTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.text },
  bookAuthor: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  status: { fontFamily: Fonts.sansMedium, fontSize: 11, color: Colors.primary, marginTop: 4 },
  linkWrap: { paddingHorizontal: 16, paddingBottom: 12 },
  logLink: {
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
  logIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    backgroundColor: Colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loading: { paddingVertical: 40 },
  center: { alignItems: 'center', gap: 10, paddingHorizontal: 32, paddingVertical: 40 },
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
