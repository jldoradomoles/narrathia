import { FlatList, Text, View } from 'react-native';
import { ADMIN_ACTION_LABELS, useAdminActions, type AdminAction, type AdminActionKind } from '@/api/admin';
import { AdminGate, AdminListState, AdminLoadMore, adminStyles, shortDate } from '@/components/admin';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui';

/** What the action was about, from its details: the book or challenge title, the user, the text. */
function subject(a: AdminAction): string | null {
  const d = a.details as Record<string, unknown>;
  const text = (k: string) => (typeof d[k] === 'string' && d[k] ? (d[k] as string) : null);
  if (a.action === 'ban_user' || a.action === 'unban_user') {
    const who = text('username') ? `@${text('username')}` : null;
    return [who, text('reason') ? `Motivo: ${text('reason')}` : null].filter(Boolean).join(' · ') || null;
  }
  const what = text('title') ?? text('excerpt');
  const author = text('author') ? `de @${text('author')}` : null;
  return [what ? `«${what}»` : null, author].filter(Boolean).join(' ') || null;
}

export default function AdminHistoryScreen() {
  return (
    <Screen scroll={false} header={<ScreenHeader title="Historial" icon="fileText" />}>
      <AdminGate>
        <History />
      </AdminGate>
    </Screen>
  );
}

function History() {
  const list = useAdminActions();
  return (
    <FlatList
      data={list.items}
      keyExtractor={(a) => a.id}
      contentContainerStyle={adminStyles.content}
      ListHeaderComponent={<AdminListState state={list.state} count={list.items.length} empty="Aún no hay acciones" onRetry={list.reload} />}
      renderItem={({ item }) => {
        const about = subject(item);
        return (
          <View style={adminStyles.card}>
            <Text style={adminStyles.title}>{ADMIN_ACTION_LABELS[item.action as AdminActionKind] ?? item.action}</Text>
            {about ? <Text style={adminStyles.body}>{about}</Text> : null}
            <Text style={adminStyles.meta}>
              {`${item.admin ? item.admin.displayName : 'Administrador borrado'} · ${shortDate(item.createdAt)}`}
            </Text>
          </View>
        );
      }}
      ListFooterComponent={<AdminLoadMore hasMore={list.state === 'ready' && list.hasMore} loading={list.loadingMore} onPress={list.loadMore} />}
    />
  );
}
