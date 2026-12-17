import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useAdminActionsApi, useAdminChallenges, type AdminChallenge } from '@/api/admin';
import {
  AdminButton,
  AdminGate,
  AdminListState,
  AdminLoadMore,
  AdminSearch,
  adminStyles,
  shortDate,
} from '@/components/admin';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';

export default function AdminChallengesScreen() {
  return (
    <Screen scroll={false} header={<ScreenHeader title="Retos de la comunidad" icon="target" />}>
      <AdminGate>
        <Challenges />
      </AdminGate>
    </Screen>
  );
}

function Challenges() {
  const [q, setQ] = useState('');
  const onSearch = useCallback((text: string) => setQ(text), []);
  const list = useAdminChallenges(q);
  const api = useAdminActionsApi();
  const [error, setError] = useState<string | null>(null);
  const remove = async (c: AdminChallenge) => {
    const ok = await confirmAction({ title: `¿Borrar el reto «${c.title}»?`, confirmText: 'Borrar', cancelText: 'Cancelar' });
    if (!ok) return;
    setError(null);
    try {
      await api.deleteChallenge(c.id);
      list.remove(c.id);
    } catch {
      setError('No se pudo borrar el reto. Inténtalo de nuevo.');
    }
  };
  return (
    <FlatList
      data={list.items}
      keyExtractor={(c) => c.id}
      contentContainerStyle={adminStyles.content}
      ListHeaderComponent={
        <>
          <AdminSearch placeholder="Buscar por título o creador" onSearch={onSearch} />
          {error ? <Text style={adminStyles.error}>{error}</Text> : null}
          <AdminListState state={list.state} count={list.items.length} empty="No hay retos de la comunidad" onRetry={list.reload} />
        </>
      }
      renderItem={({ item }) => (
        <View style={adminStyles.card}>
          <Text style={adminStyles.title}>{item.title}</Text>
          {item.description ? <Text style={adminStyles.body} numberOfLines={4}>{item.description}</Text> : null}
          <Text style={adminStyles.meta}>
            {`${item.creator ? `${item.creator.displayName} (@${item.creator.username})` : 'Usuario borrado'} · ${shortDate(item.startsOn)} – ${shortDate(item.endsOn)}`}
          </Text>
          <Text style={adminStyles.meta}>{`Completado por ${item.completedCount} ${item.completedCount === 1 ? 'lector' : 'lectores'}`}</Text>
          <View style={adminStyles.actions}>
            <AdminButton
              label="Borrar"
              tone="danger"
              disabled={api.busy}
              accessibilityLabel={`Borrar reto ${item.title}`}
              onPress={() => remove(item)}
            />
          </View>
        </View>
      )}
      ListFooterComponent={<AdminLoadMore hasMore={list.state === 'ready' && list.hasMore} loading={list.loadingMore} onPress={list.loadMore} />}
    />
  );
}
