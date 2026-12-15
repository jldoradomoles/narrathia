import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { coverColors } from '@/api/books';
import { STATUS_LABELS, useLibrary, type UserBook } from '@/api/userBooks';
import { GenreArt, type GenreKey } from '@/components/art/GenreArt';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Chip, Cover, ScreenHeader } from '@/components/ui';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

const FILTERS = ['Géneros', 'Deseos lectores', 'En lectura', 'Leídos'] as const;
type Filter = (typeof FILTERS)[number];

const GENRES: { key: GenreKey; label: string }[] = [
  { key: 'aventuras', label: 'Aventuras' },
  { key: 'historica', label: 'Novela histórica' },
  { key: 'misterio', label: 'Misterio y suspense' },
  { key: 'cienciaFiccion', label: 'Ciencia ficción' },
  { key: 'realista', label: 'Novela realista' },
  { key: 'romantica', label: 'Romántica' },
];

const POETRY = { key: 'poesia', label: 'Poesía' } as const;

/** The catalogue genres (slugs of `genres`) that each card of the grid groups. */
const GENRE_SLUGS: Record<GenreKey, string[]> = {
  aventuras: ['aventuras'],
  historica: ['novela-historica'],
  misterio: ['misterio', 'novela-negra', 'thriller'],
  cienciaFiccion: ['ciencia-ficcion', 'distopia'],
  realista: ['contemporanea', 'drama'],
  romantica: ['romantica'],
  poesia: ['poesia'],
};

const labelOf = (key: GenreKey) => (key === POETRY.key ? POETRY.label : GENRES.find((g) => g.key === key)!.label);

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
  const [genre, setGenre] = useState<GenreKey | null>(null);
  const [query, setQuery] = useState('');

  const chooseFilter = (f: Filter) => {
    setFilter(f);
    setGenre(null);
  };

  return (
    <Screen header={<ScreenHeader title="Mi biblioteca" icon="book" />}>
      <View style={styles.searchWrap}>
        <View style={styles.search}>
          <Icon name="search" size={17} color={Colors.textFaint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar libro, autor o título..."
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
            <Icon name="edit" size={16} color={Colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.bookTitle}>Mis registros de lectura</Text>
            <Text style={styles.bookAuthor}>Tus fechas, reseñas y valoraciones</Text>
          </View>
          <Icon name="chevronRight" size={16} color={Colors.textMuted} />
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {FILTERS.map((f) => (
          <Chip key={f} label={f} active={f === filter} onPress={() => chooseFilter(f)} />
        ))}
      </ScrollView>

      {filter !== 'Géneros' ? (
        <LibraryList
          select={(entries) => entriesFor(filter, entries)}
          query={query}
          emptyText="Todavía no hay libros aquí."
        />
      ) : genre ? (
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
            <Text style={styles.genreTitle}>{labelOf(genre)}</Text>
          </View>
          <LibraryList
            select={(entries) => entries.filter((e) => e.book.genres?.some((s) => GENRE_SLUGS[genre].includes(s)))}
            query={query}
            emptyText="No tienes libros de este género."
          />
        </>
      ) : (
        <GenreGrid query={query} onSelect={setGenre} />
      )}
    </Screen>
  );
}

function GenreGrid({ query, onSelect }: { query: string; onSelect: (genre: GenreKey) => void }) {
  const genres = GENRES.filter((g) => matches(g.label, query));
  const showPoetry = matches(POETRY.label, query);
  const rows: (typeof GENRES)[] = [];
  for (let i = 0; i < genres.length; i += 2) rows.push(genres.slice(i, i + 2));

  if (!genres.length && !showPoetry) return <Empty text="Ningún género coincide con tu búsqueda." />;

  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0].key} style={styles.row}>
          {row.map((g) => (
            <Pressable
              key={g.key}
              accessibilityRole="button"
              accessibilityLabel={g.label}
              onPress={() => onSelect(g.key)}
              style={({ pressed }) => [styles.card, styles.flex, pressed && { opacity: 0.85 }]}
            >
              <GenreArt genre={g.key} height={106} />
              <View style={styles.genreFooter}>
                <Icon name="book" size={13} color={Colors.primary} />
                <Text style={styles.genreLabel}>{g.label}</Text>
              </View>
            </Pressable>
          ))}
          {row.length === 1 ? <View style={styles.flex} /> : null}
        </View>
      ))}
      {showPoetry ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={POETRY.label}
          onPress={() => onSelect(POETRY.key)}
          style={({ pressed }) => [styles.card, styles.poetry, pressed && { opacity: 0.85 }]}
        >
          <View style={styles.flex}>
            <GenreArt genre={POETRY.key} height={70} />
          </View>
          <View style={styles.poetryLabel}>
            <Icon name="book" size={13} color={Colors.primary} />
            <Text style={[styles.genreLabel, styles.poetryText]}>{POETRY.label}</Text>
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

function LibraryList({
  select,
  query,
  emptyText,
}: {
  select: (entries: UserBook[]) => UserBook[];
  query: string;
  emptyText: string;
}) {
  const library = useLibrary();
  useRefreshOnFocus(library.refresh);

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

  const entries = select(library.data).filter((e) =>
    matches(`${e.book.title ?? ''} ${e.book.author ?? ''}`, query),
  );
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
  poetry: { height: 70, flexDirection: 'row' },
  poetryLabel: {
    width: 120,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(200,150,100,0.15)',
  },
  poetryText: { fontSize: 12 },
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
