import { useCallback, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAdminUsers } from '@/api/admin';
import { AdminGate, AdminListState, AdminLoadMore, AdminSearch, adminStyles } from '@/components/admin';
import { Screen } from '@/components/Screen';
import { Chip, ScreenHeader, Tag } from '@/components/ui';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';

export default function AdminUsersScreen() {
  return (
    <Screen scroll={false} header={<ScreenHeader title="Usuarios" icon="users" />}>
      <AdminGate>
        <Users />
      </AdminGate>
    </Screen>
  );
}

function Users() {
  const [q, setQ] = useState('');
  const [bannedOnly, setBannedOnly] = useState(false);
  const onSearch = useCallback((text: string) => setQ(text), []);
  const list = useAdminUsers(q, bannedOnly);
  // Coming back from a user's page after banning them shows the change.
  useRefreshOnFocus(list.reload);
  return (
    <FlatList
      data={list.items}
      keyExtractor={(u) => u.id}
      contentContainerStyle={adminStyles.content}
      ListHeaderComponent={
        <>
          <AdminSearch placeholder="Buscar por nombre o usuario" onSearch={onSearch} />
          <View style={adminStyles.chips}>
            <Chip label="Todos" active={!bannedOnly} onPress={() => setBannedOnly(false)} />
            <Chip label="Solo baneados" active={bannedOnly} onPress={() => setBannedOnly(true)} />
          </View>
          <AdminListState state={list.state} count={list.items.length} empty="No hay usuarios" onRetry={list.reload} />
        </>
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.displayName}, @${item.username}`}
          onPress={() => router.push({ pathname: '/perfil/admin/usuarios/[id]', params: { id: item.id } })}
          style={({ pressed }) => [adminStyles.card, pressed && { opacity: 0.7 }]}
        >
          <Text style={adminStyles.title}>{item.displayName}</Text>
          <Text style={adminStyles.meta}>{`@${item.username}`}</Text>
          {item.role === 'admin' || item.bannedAt ? (
            <View style={adminStyles.chips}>
              {item.role === 'admin' ? <Tag label="Administrador" small /> : null}
              {item.bannedAt ? <Tag label="Baneado" small /> : null}
            </View>
          ) : null}
        </Pressable>
      )}
      ListFooterComponent={<AdminLoadMore hasMore={list.state === 'ready' && list.hasMore} loading={list.loadingMore} onPress={list.loadMore} />}
    />
  );
}
