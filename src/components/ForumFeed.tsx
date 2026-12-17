import { useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { POST_CATEGORIES, useForum, type ForumPost, type PostCategory } from '@/api/forum';
import { useMe } from '@/api/me';
import { BANNED_MESSAGE, isBanned } from '@/api/client';
import { useUploadImage } from '@/api/uploads';
import { Composer, PostCard, sendErrorText } from '@/components/forum';
import { Chip } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import type { PickedImage } from '@/lib/imagePicker';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/**
 * A list of forum posts with its composer: the global forum (with category filters) or, with `clubId`,
 * a club's wall. `header` goes above the composer; without `canPost` there is no composer.
 */
export function ForumFeed({ header, clubId, canPost = true }: { header: ReactNode; clubId?: string; canPost?: boolean }) {
  const [category, setCategory] = useState<PostCategory | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const forum = useForum({ category, clubId });
  const me = useMe();
  const { upload, uploading } = useUploadImage();
  const myId = me.state === 'ready' ? me.data.id : null;
  useRefreshOnFocus(forum.refresh);

  const publish = async (text: string, title?: string, image?: PickedImage) => {
    setSendError(null);
    let imageUrl: string | undefined;
    if (image) {
      try {
        imageUrl = await upload('post', image.base64);
      } catch (e) {
        setSendError(isBanned(e) ? BANNED_MESSAGE : 'No se pudo subir la imagen. Inténtalo de nuevo.');
        throw e;
      }
    }
    try {
      await forum.publish(text, category ?? 'varios', title, imageUrl);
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

  const listHeader = (
    <View>
      {header}
      {canPost ? (
        <View style={styles.pad}>
          <Composer
            placeholder="Escribe un mensaje..."
            titlePlaceholder="Título (opcional)"
            allowImage
            sendLabel="Publicar mensaje"
            sending={forum.publishing || uploading}
            onSend={publish}
          />
          {sendError ? <Text style={styles.sendError}>{sendError}</Text> : null}
        </View>
      ) : null}
      {clubId ? (
        <View style={styles.gap} />
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="Todos" active={category === null} onPress={() => setCategory(null)} />
          {POST_CATEGORIES.map((c) => (
            <Chip key={c.value} label={c.label} active={category === c.value} onPress={() => setCategory(c.value)} />
          ))}
        </ScrollView>
      )}
    </View>
  );

  return (
    <FlatList
      data={forum.state === 'ready' ? forum.items : []}
      keyExtractor={(p) => p.id}
      ListHeaderComponent={listHeader}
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
            <Text style={styles.statusTitle}>{clubId ? 'No se pudieron cargar los mensajes' : 'No se pudo cargar el foro'}</Text>
            <Pressable accessibilityRole="button" onPress={forum.reload} style={styles.retry}>
              <Text style={styles.retryText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.status}>
            <Text style={styles.statusTitle}>{clubId ? 'Aún no hay mensajes en este club' : 'Aún no hay mensajes'}</Text>
            {canPost ? <Text style={styles.statusText}>Escribe el primero y empieza la conversación.</Text> : null}
          </View>
        )
      }
      ListFooterComponent={forum.loadingMore ? <ActivityIndicator color={Colors.primary} style={styles.more} /> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 28 },
  pad: { paddingHorizontal: 20 },
  gap: { height: 16 },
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
