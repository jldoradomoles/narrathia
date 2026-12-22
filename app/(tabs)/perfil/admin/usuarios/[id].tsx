import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAdminActionsApi, useAdminUser, type AdminUserDetail } from '@/api/admin';
import { useMe } from '@/api/me';
import { AdminButton, AdminGate, adminStyles, shortDate } from '@/components/admin';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/theme';

const MAX_REASON = 300;

export default function AdminUserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen scroll={false} header={<ScreenHeader title="Usuario" icon="user" />}>
      <AdminGate>
        <UserDetail id={id} />
      </AdminGate>
    </Screen>
  );
}

function UserDetail({ id }: { id: string }) {
  const result = useAdminUser(id);
  const me = useMe();
  const api = useAdminActionsApi();
  const [user, setUser] = useState<AdminUserDetail | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Copy the loaded user once per load: banning replaces it with the API's answer.
  const loaded = result.state === 'ready' ? result.data : null;
  useEffect(() => {
    if (loaded) setUser(loaded);
  }, [loaded]);

  if (result.state === 'loading' || (result.state === 'ready' && !user)) {
    return <ActivityIndicator color={Colors.primary} style={styles.status} accessibilityLabel="Cargando" />;
  }
  if (result.state === 'error' || !user) {
    return <Text style={styles.statusText}>{result.state === 'error' && result.status === 404 ? 'Este usuario no existe' : 'No se pudo cargar el usuario'}</Text>;
  }

  const isMe = me.state === 'ready' && me.data.id === user.id;
  // Keep what the answer leaves out (an older API answers without the activity counts).
  const update = (answer: Partial<AdminUserDetail>) => setUser((prev) => (prev ? { ...prev, ...answer } : prev));
  const ban = async () => {
    setError(null);
    try {
      update(await api.ban(user.id, reason));
      setReason('');
    } catch {
      setError('No se pudo banear. Inténtalo de nuevo.');
    }
  };
  const unban = async () => {
    setError(null);
    try {
      update(await api.unban(user.id));
    } catch {
      setError('No se pudo quitar el baneo. Inténtalo de nuevo.');
    }
  };

  const counts: [string, number][] = [
    ['mensajes', user.counts.posts],
    ['comentarios', user.counts.comments],
    ['libros leídos', user.counts.booksRead],
    ['clubes', user.counts.clubs],
    ['retos creados', user.counts.challenges],
  ];

  return (
    <ScrollView contentContainerStyle={adminStyles.content} keyboardShouldPersistTaps="handled">
      <View style={adminStyles.card}>
        <Text style={styles.name}>{user.displayName}</Text>
        <Text style={adminStyles.meta}>{`@${user.username} · desde ${shortDate(user.createdAt)}`}</Text>
        <View style={styles.counts}>
          {counts.map(([label, value]) => (
            <View key={label} style={styles.count}>
              <Text style={styles.countValue}>{value}</Text>
              <Text style={adminStyles.meta}>{label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={adminStyles.card}>
        <Text style={adminStyles.title}>Modo solo lectura</Text>
        {user.role === 'admin' ? (
          <Text style={adminStyles.body}>Es administrador: no se puede banear.</Text>
        ) : isMe ? (
          <Text style={adminStyles.body}>No puedes banearte a ti mismo.</Text>
        ) : user.bannedAt ? (
          <>
            <Text style={adminStyles.body}>
              {`Baneado desde el ${shortDate(user.bannedAt)}.${user.banReason ? ` Motivo: ${user.banReason}` : ''}`}
            </Text>
            <View style={adminStyles.actions}>
              <AdminButton label="Quitar baneo" tone="primary" disabled={api.busy} onPress={unban} />
            </View>
          </>
        ) : (
          <>
            <Text style={adminStyles.body}>
              Podrá seguir leyendo y registrando sus lecturas, pero no publicar mensajes, comentarios, clubes, retos ni libros.
            </Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Motivo (opcional)"
              placeholderTextColor={Colors.textSecondary}
              maxLength={MAX_REASON}
              multiline
              style={styles.input}
            />
            <View style={adminStyles.actions}>
              <AdminButton label="Banear" tone="danger" disabled={api.busy} onPress={ban} />
            </View>
          </>
        )}
        {error ? <Text style={adminStyles.error}>{error}</Text> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  status: { marginTop: 24 },
  statusText: { marginTop: 24, fontFamily: Fonts.sans, fontSize: 14, color: Colors.textSecondary, textAlign: 'center' },
  name: { fontFamily: Fonts.serifSemiBold, fontSize: 20, color: Colors.text },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 6 },
  count: { alignItems: 'center', minWidth: 56 },
  countValue: { fontFamily: Fonts.sansBold, fontSize: 18, color: Colors.primary },
  input: {
    minHeight: 60,
    borderWidth: 1,
    borderColor: Colors.chipBorder,
    borderRadius: Radius.sm,
    padding: 10,
    fontFamily: Fonts.sans,
    fontSize: 14,
    color: Colors.text,
    textAlignVertical: 'top',
  },
});
