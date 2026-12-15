import { useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { usePostThread, type ForumComment } from '@/api/forum';
import { Composer, ForumAvatar, PostCard, sendErrorText } from '@/components/forum';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui';
import { formatPostDate } from '@/lib/forumDate';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

export default function ConversacionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const thread = usePostThread(id);
  const [sendError, setSendError] = useState<string | null>(null);

  const comment = async (text: string) => {
    setSendError(null);
    try {
      await thread.addComment(text);
    } catch (e) {
      setSendError(sendErrorText(e));
      throw e;
    }
  };

  const failed = thread.postState === 'error' || thread.commentsState === 'error';

  return (
    <Screen header={<ScreenHeader title="Conversación" icon="chat" />} scroll={false}>
      {failed ? (
        <View style={styles.status}>
          <Text style={styles.statusTitle}>No se pudo cargar la conversación</Text>
          <Pressable accessibilityRole="button" onPress={thread.reload} style={styles.retry}>
            <Text style={styles.retryText}>Reintentar</Text>
          </Pressable>
        </View>
      ) : !thread.post ? (
        <ActivityIndicator color={Colors.primary} style={styles.status} />
      ) : (
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <FlatList
            data={thread.comments ?? []}
            keyExtractor={(c) => c.id}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
            ListHeaderComponent={
              <View>
                <PostCard post={thread.post} onLike={thread.toggleLike} full />
                <Text style={styles.section}>Comentarios ({thread.post.commentCount})</Text>
              </View>
            }
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            renderItem={({ item }) => <CommentRow comment={item} />}
            ListEmptyComponent={
              thread.comments ? (
                <Text style={styles.empty}>Nadie ha comentado todavía. ¡Sé la primera persona!</Text>
              ) : (
                <ActivityIndicator color={Colors.primary} />
              )
            }
          />
          <View style={styles.composer}>
            {sendError ? <Text style={styles.sendError}>{sendError}</Text> : null}
            <Composer
              placeholder="Escribe un comentario..."
              sendLabel="Publicar comentario"
              sending={thread.sending}
              onSend={comment}
            />
          </View>
        </KeyboardAvoidingView>
      )}
    </Screen>
  );
}

function CommentRow({ comment }: { comment: ForumComment }) {
  return (
    <View style={styles.comment}>
      <ForumAvatar user={comment.user} size={38} />
      <View style={styles.commentBody}>
        <View style={styles.commentHead}>
          <Text style={styles.commentName} numberOfLines={1}>
            {comment.user.displayName}
          </Text>
          <Text style={styles.commentDate}>{formatPostDate(comment.createdAt)}</Text>
        </View>
        <Text style={styles.commentText}>{comment.content}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 20 },
  section: { fontFamily: Fonts.serifSemiBold, fontSize: 17, color: Colors.text, marginTop: 22, marginBottom: 12 },
  separator: { height: 10 },
  comment: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  commentBody: { flex: 1 },
  commentHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  commentName: { flexShrink: 1, fontFamily: Fonts.serifBold, fontSize: 15, color: Colors.primary },
  commentDate: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.textMuted },
  commentText: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20, color: Colors.text, marginTop: 3 },
  empty: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted, textAlign: 'center', marginTop: 8 },
  composer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, backgroundColor: Colors.background },
  sendError: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.primary, marginBottom: 8, textAlign: 'center' },
  status: { alignItems: 'center', paddingHorizontal: 40, paddingTop: 40, gap: 8 },
  statusTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 18, color: Colors.primary, textAlign: 'center' },
  retry: {
    marginTop: 6,
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 8,
    boxShadow: Shadows.raised,
  },
  retryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.white },
});
