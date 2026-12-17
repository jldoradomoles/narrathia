import { useCallback, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BOOK_GAP_LABELS, BOOK_GAPS, useAdminBooks, type BookGap } from '@/api/admin';
import { coverColors } from '@/api/books';
import { AdminGate, AdminListState, AdminLoadMore, AdminSearch, adminStyles } from '@/components/admin';
import { Screen } from '@/components/Screen';
import { Chip, Cover, ScreenHeader } from '@/components/ui';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';

export default function AdminBooksScreen() {
  return (
    <Screen scroll={false} header={<ScreenHeader title="Libros" icon="book" />}>
      <AdminGate>
        <Books />
      </AdminGate>
    </Screen>
  );
}

/** «Sin portada», «Sin género»… */
const gapChip = (g: BookGap) => `Sin ${BOOK_GAP_LABELS[g]}`;

function Books() {
  const [missing, setMissing] = useState<BookGap | 'any'>('any');
  const [q, setQ] = useState('');
  const onSearch = useCallback((text: string) => setQ(text), []);
  const list = useAdminBooks(missing, q);
  // A book that was completed leaves the list when the admin comes back.
  useRefreshOnFocus(list.reload);
  return (
    <FlatList
      data={list.items}
      keyExtractor={(b) => b.id}
      contentContainerStyle={adminStyles.content}
      ListHeaderComponent={
        <>
          <AdminSearch placeholder="Buscar por título, autor o ISBN" onSearch={onSearch} />
          <View style={adminStyles.chips}>
            <Chip label="Todo" active={missing === 'any'} onPress={() => setMissing('any')} />
            {BOOK_GAPS.map((g) => (
              <Chip key={g} label={gapChip(g)} active={missing === g} onPress={() => setMissing(g)} />
            ))}
          </View>
          <AdminListState state={list.state} count={list.items.length} empty="No hay libros incompletos" onRetry={list.reload} />
        </>
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Editar ${item.title}`}
          onPress={() => router.push({ pathname: '/perfil/admin/libros/[id]', params: { id: item.id } })}
          style={({ pressed }) => [adminStyles.card, { flexDirection: 'row', gap: 12 }, pressed && { opacity: 0.7 }]}
        >
          <Cover colors={coverColors(item.id)} width={44} height={64} uri={item.coverUrl} iconSize={16} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={adminStyles.title} numberOfLines={2}>{item.title}</Text>
            <Text style={adminStyles.meta} numberOfLines={1}>{item.author}</Text>
            {item.missing.length ? (
              <Text style={adminStyles.meta}>{`Falta: ${item.missing.map((g) => BOOK_GAP_LABELS[g]).join(', ')}`}</Text>
            ) : null}
          </View>
        </Pressable>
      )}
      ListFooterComponent={<AdminLoadMore hasMore={list.state === 'ready' && list.hasMore} loading={list.loadingMore} onPress={list.loadMore} />}
    />
  );
}
