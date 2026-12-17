import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useAdminActionsApi, useAdminComments, useAdminPosts, type AdminComment, type AdminPost } from '@/api/admin';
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
import { Chip, ScreenHeader } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';

type Tab = 'posts' | 'comments';

export default function AdminContentScreen() {
  return (
    <Screen scroll={false} header={<ScreenHeader title="Mensajes y comentarios" icon="chat" />}>
      <AdminGate>
        <Content />
      </AdminGate>
    </Screen>
  );
}

function Content() {
  const [tab, setTab] = useState<Tab>('posts');
  const [q, setQ] = useState('');
  const onSearch = useCallback((text: string) => setQ(text), []);
  return (
    <View style={{ flex: 1 }}>
      <View style={[adminStyles.content, { paddingBottom: 0 }]}>
        <View style={adminStyles.chips}>
          <Chip label="Mensajes" active={tab === 'posts'} onPress={() => setTab('posts')} />
          <Chip label="Comentarios" active={tab === 'comments'} onPress={() => setTab('comments')} />
        </View>
        <AdminSearch placeholder="Buscar por texto o usuario" onSearch={onSearch} />
      </View>
      {tab === 'posts' ? <Posts q={q} /> : <Comments q={q} />}
    </View>
  );
}

const author = (u: { displayName: string; username: string } | null) => (u ? `${u.displayName} (@${u.username})` : 'Usuario borrado');

function Posts({ q }: { q: string }) {
  const list = useAdminPosts(q);
  const api = useAdminActionsApi();
  const [error, setError] = useState<string | null>(null);
  const remove = async (p: AdminPost) => {
    const ok = await confirmAction({ title: '¿Borrar este mensaje y sus comentarios?', confirmText: 'Borrar', cancelText: 'Cancelar' });
    if (!ok) return;
    setError(null);
    try {
      await api.deletePost(p.id);
      list.remove(p.id);
    } catch {
      setError('No se pudo borrar el mensaje. Inténtalo de nuevo.');
    }
  };
  return (
    <FlatList
      data={list.items}
      keyExtractor={(p) => p.id}
      contentContainerStyle={adminStyles.content}
      ListHeaderComponent={
        <>
          {error ? <Text style={adminStyles.error}>{error}</Text> : null}
          <AdminListState state={list.state} count={list.items.length} empty="No hay mensajes" onRetry={list.reload} />
        </>
      }
      renderItem={({ item }) => (
        <View style={adminStyles.card}>
          <Text style={adminStyles.meta}>
            {`${author(item.user)} · ${item.club ? `Club ${item.club.name}` : 'Foro'} · ${shortDate(item.createdAt)}`}
          </Text>
          {item.title ? <Text style={adminStyles.title}>{item.title}</Text> : null}
          <Text style={adminStyles.body} numberOfLines={6}>{item.content}</Text>
          <Text style={adminStyles.meta}>
            {`${item.commentCount} ${item.commentCount === 1 ? 'comentario' : 'comentarios'}${item.imageUrl ? ' · con imagen' : ''}`}
          </Text>
          <View style={adminStyles.actions}>
            <AdminButton
              label="Borrar"
              tone="danger"
              disabled={api.busy}
              accessibilityLabel={`Borrar mensaje de ${item.user?.displayName ?? 'usuario borrado'}`}
              onPress={() => remove(item)}
            />
          </View>
        </View>
      )}
      ListFooterComponent={<AdminLoadMore hasMore={list.state === 'ready' && list.hasMore} loading={list.loadingMore} onPress={list.loadMore} />}
    />
  );
}

function Comments({ q }: { q: string }) {
  const list = useAdminComments(q);
  const api = useAdminActionsApi();
  const [error, setError] = useState<string | null>(null);
  const remove = async (c: AdminComment) => {
    const ok = await confirmAction({ title: '¿Borrar este comentario?', confirmText: 'Borrar', cancelText: 'Cancelar' });
    if (!ok) return;
    setError(null);
    try {
      await api.deleteComment(c.id);
      list.remove(c.id);
    } catch {
      setError('No se pudo borrar el comentario. Inténtalo de nuevo.');
    }
  };
  return (
    <FlatList
      data={list.items}
      keyExtractor={(c) => c.id}
      contentContainerStyle={adminStyles.content}
      ListHeaderComponent={
        <>
          {error ? <Text style={adminStyles.error}>{error}</Text> : null}
          <AdminListState state={list.state} count={list.items.length} empty="No hay comentarios" onRetry={list.reload} />
        </>
      }
      renderItem={({ item }) => (
        <View style={adminStyles.card}>
          <Text style={adminStyles.meta}>{`${author(item.user)} · ${shortDate(item.createdAt)}`}</Text>
          <Text style={adminStyles.body} numberOfLines={6}>{item.content}</Text>
          <Text style={adminStyles.meta} numberOfLines={1}>{`En: ${item.post.title ?? item.post.excerpt}`}</Text>
          <View style={adminStyles.actions}>
            <AdminButton
              label="Borrar"
              tone="danger"
              disabled={api.busy}
              accessibilityLabel={`Borrar comentario de ${item.user?.displayName ?? 'usuario borrado'}`}
              onPress={() => remove(item)}
            />
          </View>
        </View>
      )}
      ListFooterComponent={<AdminLoadMore hasMore={list.state === 'ready' && list.hasMore} loading={list.loadingMore} onPress={list.loadMore} />}
    />
  );
}
