import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { coverColors, useBooks, type BookSummary } from '@/api/books';
import { useClub, useSetClubBook } from '@/api/clubs';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Cover, ScreenHeader } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/** Picks the club's current book from the catalogue (club admins only; the API enforces it). */
export default function LibroDelClubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const club = useClub(id);
  const { setBook, saving } = useSetClubBook(id);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const books = useBooks(search ? { q: search, limit: 20 } : { sort: 'rating', limit: 20 });
  const hasCurrent = club.state === 'ready' && club.data.currentBook !== null;

  const apply = async (bookId: string | null) => {
    setError(null);
    try {
      await setBook(bookId);
      router.back();
    } catch {
      setError('No se pudo cambiar el libro. Inténtalo de nuevo.');
    }
  };

  const choose = async (book: BookSummary) => {
    if (saving) return;
    const ok = await confirmAction({ title: `¿Leer "${book.title}" en el club?`, confirmText: 'Leer', cancelText: 'Cancelar' });
    if (ok) await apply(book.id);
  };

  const clear = async () => {
    if (saving) return;
    const ok = await confirmAction({ title: '¿Dejar el club sin libro?', confirmText: 'Dejar', cancelText: 'Cancelar' });
    if (ok) await apply(null);
  };

  const header = (
    <View style={styles.top}>
      <View style={styles.search}>
        <Icon name="search" size={20} color={Colors.placeholder} />
        <TextInput
          accessibilityLabel="Buscar libro"
          placeholder="Título o autor"
          placeholderTextColor={Colors.placeholder}
          style={styles.searchInput}
          returnKeyType="search"
          value={text}
          onChangeText={(value) => {
            setText(value);
            if (value.trim() === '') setSearch('');
          }}
          onSubmitEditing={() => setSearch(text.trim())}
        />
      </View>
      {hasCurrent ? (
        <Pressable accessibilityRole="button" onPress={() => void clear()} hitSlop={8} style={styles.clear}>
          <Text style={styles.clearText}>Dejar sin libro</Text>
        </Pressable>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {search ? 'Resultados' : 'Mejor valorados'}
      </Text>
    </View>
  );

  return (
    <Screen scroll={false} header={<ScreenHeader title="Libro del club" icon="book" />}>
      <FlatList
        data={books.state === 'ready' ? books.data.items : []}
        keyExtractor={(b) => b.id}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.title}
            onPress={() => void choose(item)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Cover colors={coverColors(item.id)} uri={item.coverUrl} width={44} height={62} />
            <View style={styles.rowText}>
              <Text numberOfLines={2} style={styles.title}>
                {item.title}
              </Text>
              <Text numberOfLines={1} style={styles.author}>
                {item.author}
              </Text>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          books.state === 'loading' ? (
            <ActivityIndicator color={Colors.primary} style={styles.status} />
          ) : books.state === 'error' ? (
            <View style={styles.status}>
              <Text style={styles.statusText}>No se pudieron cargar los libros</Text>
              <Pressable accessibilityRole="button" onPress={books.reload} hitSlop={8}>
                <Text style={styles.clearText}>Reintentar</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={[styles.status, styles.statusText]}>No hay libros con esa búsqueda</Text>
          )
        }
        ListFooterComponent={
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/inicio/nuevo-libro')}
            style={({ pressed }) => [styles.add, pressed && styles.pressed]}
          >
            <Icon name="plus" size={16} color={Colors.primary} />
            <Text style={styles.clearText}>¿No lo encuentras? Añádelo al catálogo</Text>
          </Pressable>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  top: { gap: 12, marginBottom: 12 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.card,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    paddingHorizontal: 16,
    boxShadow: Shadows.card,
  },
  searchInput: { flex: 1, paddingVertical: 12, fontFamily: Fonts.sans, fontSize: 15, color: Colors.text },
  clear: { alignSelf: 'center' },
  clearText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  error: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.primary, textAlign: 'center' },
  sectionTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 18, color: Colors.primary, marginTop: 4 },
  separator: { height: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
  },
  rowText: { flex: 1, gap: 2 },
  title: { fontFamily: Fonts.serifSemiBold, fontSize: 15, color: Colors.text },
  author: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.textMuted },
  status: { alignItems: 'center', paddingVertical: 24, gap: 8, textAlign: 'center' },
  statusText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted },
  add: { marginTop: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  pressed: { opacity: 0.85 },
});
