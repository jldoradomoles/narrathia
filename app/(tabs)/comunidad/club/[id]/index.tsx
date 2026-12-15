import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { coverColors } from '@/api/books';
import { useClub, type ClubDetail } from '@/api/clubs';
import { useMe } from '@/api/me';
import { memberCountText } from '@/components/ClubList';
import { ForumFeed } from '@/components/ForumFeed';
import { ClubEmblem } from '@/components/ClubEmblem';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { BackButton, Cover } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/** A reading club: who it is, what it reads, and its message wall. */
export default function ClubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const club = useClub(id);
  const me = useMe();
  const [actionError, setActionError] = useState<string | null>(null);
  useRefreshOnFocus(club.refresh);

  const join = async () => {
    setActionError(null);
    try {
      await club.join();
    } catch {
      setActionError('No se pudo unir al club. Inténtalo de nuevo.');
    }
  };

  const leave = async () => {
    if (me.state !== 'ready') return;
    const ok = await confirmAction({ title: '¿Salir de este club?', confirmText: 'Salir', cancelText: 'Cancelar' });
    if (!ok) return;
    setActionError(null);
    try {
      await club.leave(me.data.id);
    } catch {
      setActionError('No se pudo salir del club. Inténtalo de nuevo.');
    }
  };

  const topBar = (
    <View style={styles.topBar}>
      <BackButton />
    </View>
  );

  if (club.state !== 'ready') {
    return (
      <Screen scroll={false}>
        {topBar}
        {club.state === 'loading' ? (
          <ActivityIndicator color={Colors.primary} style={styles.status} />
        ) : (
          <View style={styles.status}>
            <Text style={styles.statusTitle}>
              {club.status === 404 ? 'Este club no existe o es privado' : 'No se pudo cargar el club'}
            </Text>
            {club.status !== 404 ? (
              <Pressable accessibilityRole="button" onPress={club.reload} style={styles.button}>
                <Text style={styles.buttonText}>Reintentar</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </Screen>
    );
  }

  const data = club.data;
  return (
    <Screen scroll={false}>
      <ForumFeed
        clubId={data.id}
        canPost={data.isMember}
        header={
          <View>
            {topBar}
            <ClubHeader club={data} />
            <View style={styles.actions}>
              {data.isMember ? (
                <View style={styles.memberActions}>
                  {data.myRole === 'admin' ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => router.push({ pathname: '/comunidad/club/[id]/editar', params: { id: data.id } })}
                      style={styles.edit}
                    >
                      <Icon name="edit" size={15} color={Colors.primary} />
                      <Text style={styles.editText}>Editar club</Text>
                    </Pressable>
                  ) : null}
                  <Pressable accessibilityRole="button" onPress={leave} disabled={club.busy} hitSlop={8}>
                    <Text style={styles.leave}>Salir del club</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: club.busy }}
                  onPress={join}
                  disabled={club.busy}
                  style={[styles.button, club.busy && styles.buttonBusy]}
                >
                  <Text style={styles.buttonText}>Unirme</Text>
                </Pressable>
              )}
              {actionError ? <Text style={styles.error}>{actionError}</Text> : null}
            </View>
          </View>
        }
      />
    </Screen>
  );
}

function ClubHeader({ club }: { club: ClubDetail }) {
  return (
    <View style={styles.header}>
      <View style={styles.emblem}>
        <ClubEmblem coverUrl={club.coverUrl} size={58} />
      </View>
      <Text accessibilityRole="header" style={styles.name}>
        {club.name}
      </Text>
      {club.description ? <Text style={styles.description}>{club.description}</Text> : null}
      <Text style={styles.meta}>{memberCountText(club.memberCount)}</Text>
      {club.currentBook ? (
        <View style={styles.book}>
          <Cover colors={coverColors(club.currentBook.id)} uri={club.currentBook.coverUrl} width={44} height={62} />
          <View style={styles.bookText}>
            <Text style={styles.bookLabel}>Leyendo ahora</Text>
            <Text numberOfLines={2} style={styles.bookTitle}>
              {club.currentBook.title}
            </Text>
            <Text numberOfLines={1} style={styles.bookAuthor}>
              {club.currentBook.author}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { height: 52, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
  header: { alignItems: 'center', paddingHorizontal: 24, gap: 6 },
  emblem: { borderRadius: 29, boxShadow: Shadows.card, marginBottom: 4 },
  name: { fontFamily: Fonts.serifBold, fontSize: 26, color: Colors.primary, textAlign: 'center' },
  description: { fontFamily: Fonts.sans, fontSize: 15, lineHeight: 21, color: Colors.text, textAlign: 'center' },
  meta: { fontFamily: Fonts.sansMedium, fontSize: 13, color: Colors.textMuted },
  book: {
    marginTop: 10,
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
  },
  bookText: { flex: 1, justifyContent: 'center', gap: 2 },
  bookLabel: { fontFamily: Fonts.sansSemiBold, fontSize: 12, color: Colors.gold },
  bookTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 16, color: Colors.text },
  bookAuthor: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.textMuted },
  actions: { alignItems: 'center', paddingVertical: 16, gap: 8 },
  button: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: 26,
    paddingVertical: 10,
    boxShadow: Shadows.raised,
  },
  buttonBusy: { opacity: 0.6 },
  buttonText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.white },
  memberActions: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  edit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  editText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  leave: { fontFamily: Fonts.sansMedium, fontSize: 13, color: Colors.textMuted, textDecorationLine: 'underline' },
  error: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.primary, textAlign: 'center' },
  status: { alignItems: 'center', paddingHorizontal: 40, paddingTop: 48, gap: 12 },
  statusTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 18, color: Colors.primary, textAlign: 'center' },
});
