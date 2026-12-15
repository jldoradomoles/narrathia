import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { POST_CATEGORIES, useForum, type ForumPost, type PostCategory } from '@/api/forum';
import { useMe } from '@/api/me';
import { Composer, PostCard, sendErrorText } from '@/components/forum';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { BackButton, Chip } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

export default function ForoScreen() {
  const [category, setCategory] = useState<PostCategory | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const forum = useForum({ category });
  const me = useMe();
  const myId = me.state === 'ready' ? me.data.id : null;
  useRefreshOnFocus(forum.refresh);

  const publish = async (text: string) => {
    setSendError(null);
    try {
      await forum.publish(text, category ?? 'varios');
    } catch (e) {
      setSendError(sendErrorText(e));
      throw e;
    }
  };

  const askToDelete = async (post: ForumPost) => {
    const ok = await confirmAction({ title: '¿Borrar este mensaje?', confirmText: 'Borrar', cancelText: 'Cancelar' });
    if (!ok) return;
    try {
      await forum.remove(post.id);
    } catch {
      setSendError('No se pudo borrar el mensaje. Inténtalo de nuevo.');
    }
  };

  const header = (
    <View>
      <View style={styles.topBar}>
        <BackButton />
      </View>
      <View style={styles.hero}>
        <View style={styles.badge}>
          <Icon name="chat" size={30} color={Colors.primary} strokeWidth={1.6} />
        </View>
        <View style={styles.ribbon}>
          <Text accessibilityRole="header" style={styles.title}>
            El Foro de Narrathia
          </Text>
        </View>
        <Text style={styles.subtitle}>Comparte, comenta, pregunta y recomienda lo que quieras sobre tus lecturas.</Text>
      </View>
      <View style={styles.pad}>
        <Composer placeholder="Escribe un mensaje..." sendLabel="Publicar mensaje" sending={forum.publishing} onSend={publish} />
        {sendError ? <Text style={styles.sendError}>{sendError}</Text> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="Todos" active={category === null} onPress={() => setCategory(null)} />
        {POST_CATEGORIES.map((c) => (
          <Chip key={c.value} label={c.label} active={category === c.value} onPress={() => setCategory(c.value)} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <Screen scroll={false}>
      <FlatList
        data={forum.state === 'ready' ? forum.items : []}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <View style={styles.pad}>
            <PostCard
              post={item}
              onPress={() => router.push({ pathname: '/comunidad/[id]', params: { id: item.id } })}
              onLike={() => forum.toggleLike(item.id)}
              onMore={item.user.id === myId ? () => askToDelete(item) : undefined}
            />
          </View>
        )}
        onEndReached={forum.loadMore}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          forum.state === 'loading' ? (
            <ActivityIndicator color={Colors.primary} style={styles.status} />
          ) : forum.state === 'error' ? (
            <View style={styles.status}>
              <Text style={styles.statusTitle}>No se pudo cargar el foro</Text>
              <Pressable accessibilityRole="button" onPress={forum.reload} style={styles.retry}>
                <Text style={styles.retryText}>Reintentar</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.status}>
              <Text style={styles.statusTitle}>Aún no hay mensajes</Text>
              <Text style={styles.statusText}>Escribe el primero y empieza la conversación.</Text>
            </View>
          )
        }
        ListFooterComponent={forum.loadingMore ? <ActivityIndicator color={Colors.primary} style={styles.more} /> : undefined}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 28 },
  topBar: { height: 52, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
  hero: { alignItems: 'center', paddingHorizontal: 28, marginTop: -40 },
  badge: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: Shadows.card,
    zIndex: 1,
    marginBottom: -12,
  },
  ribbon: {
    backgroundColor: Colors.chip,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.gold,
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 8,
    boxShadow: Shadows.card,
  },
  title: { fontFamily: Fonts.serifBold, fontSize: 26, color: Colors.primary, textAlign: 'center' },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: Colors.text,
    textAlign: 'center',
    marginTop: 14,
    marginBottom: 16,
  },
  pad: { paddingHorizontal: 20 },
  sendError: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.primary, marginTop: 8, textAlign: 'center' },
  chips: { gap: 8, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 },
  separator: { height: 14 },
  status: { alignItems: 'center', paddingHorizontal: 40, paddingTop: 32, gap: 8 },
  statusTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 18, color: Colors.primary, textAlign: 'center' },
  statusText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted, textAlign: 'center' },
  retry: {
    marginTop: 6,
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 8,
    boxShadow: Shadows.raised,
  },
  retryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.white },
  more: { marginTop: 16 },
});
