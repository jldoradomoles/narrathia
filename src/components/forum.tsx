import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { ApiError, BANNED_MESSAGE, isBanned } from '@/api/client';
import { POST_CATEGORIES, type ForumPost, type ForumUser, type PostCategory } from '@/api/forum';
import { avatarSource, isRemoteAvatar } from '@/lib/avatars';
import type { PickedImage } from '@/lib/imagePicker';
import { formatPostDate } from '@/lib/forumDate';
import { Colors, Fonts, Radius, Shadows } from '@/theme';
import { Icon, type IconName } from './Icon';
import { ImagePickerButton } from './ImagePickerButton';

const MAX_LENGTH = 2000;
const MAX_TITLE_LENGTH = 120;

/** The decorative mark in the corner of each card, one per category. */
const CATEGORY_ICON: Record<PostCategory, IconName> = {
  recomendaciones: 'book',
  preguntas: 'chat',
  varios: 'star',
};

/** Why a message or comment could not be sent, in words for the user. */
export function sendErrorText(e: unknown): string {
  if (isBanned(e)) return BANNED_MESSAGE;
  if (e instanceof ApiError && e.status === 429) return 'Has escrito mucho hoy. Vuelve a intentarlo mañana.';
  return 'No se pudo publicar. Inténtalo de nuevo.';
}

export const categoryLabel = (c: PostCategory) => POST_CATEGORIES.find((x) => x.value === c)?.label ?? '';

export function ForumAvatar({ user, size = 56 }: { user: ForumUser; size?: number }) {
  return (
    <View style={[styles.avatarRing, { width: size + 6, height: size + 6, borderRadius: (size + 6) / 2 }]}>
      <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
        <Image
          source={avatarSource(user.avatarUrl)}
          style={isRemoteAvatar(user.avatarUrl) ? styles.avatarFill : styles.avatarPreset}
          contentFit="cover"
          accessible
          accessibilityLabel={`Avatar de ${user.displayName}`}
        />
      </View>
    </View>
  );
}

/** One forum message: author, when, text, likes and comments. */
export function PostCard({
  post,
  onPress,
  onLike,
  onMore,
  full = false,
}: {
  post: ForumPost;
  onPress?: () => void;
  onLike: () => void;
  /** Only for the user's own posts. */
  onMore?: () => void;
  /** Show the whole text (conversation screen) instead of the first lines. */
  full?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityHint={onPress ? 'Abre la conversación' : undefined}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.corner} accessible accessibilityLabel={categoryLabel(post.category)}>
        <Icon name={CATEGORY_ICON[post.category]} size={26} color={Colors.goldLight} strokeWidth={1.4} />
      </View>
      <View style={styles.top}>
        <ForumAvatar user={post.user} />
        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={1}>
            {post.user.displayName}
          </Text>
          <Text style={styles.date}>{formatPostDate(post.createdAt)}</Text>
          {post.title ? <Text style={styles.title}>{post.title}</Text> : null}
          <Text style={styles.content} numberOfLines={full ? undefined : 6}>
            {post.content}
          </Text>
        </View>
      </View>
      {post.imageUrl ? (
        <Image
          source={{ uri: post.imageUrl }}
          style={styles.postImage}
          contentFit="cover"
          accessible
          accessibilityLabel="Imagen del mensaje"
        />
      ) : null}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Me gusta"
          accessibilityState={{ selected: post.likedByMe }}
          onPress={onLike}
          hitSlop={8}
          style={styles.action}
        >
          <Icon name="heart" size={20} color={Colors.primary} filled={post.likedByMe} />
          <Text style={styles.count}>{post.likeCount}</Text>
        </Pressable>
        <View style={styles.action} accessible accessibilityLabel={`${post.commentCount} comentarios`}>
          <Icon name="comment" size={19} color={Colors.primary} />
          <Text style={styles.count}>{post.commentCount}</Text>
        </View>
        <View style={styles.spacer} />
        {onMore ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Más opciones" onPress={onMore} hitSlop={10}>
            <Icon name="more" size={22} color={Colors.primary} strokeWidth={2.4} />
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * The pill where a message or comment is written, with its send button.
 * With `titlePlaceholder`, an optional one-line title goes above it, and with `allowImage` an image from the
 * device can go with it (forum messages, not comments). The image is not uploaded here: `onSend` gets it.
 */
export function Composer({
  placeholder,
  titlePlaceholder,
  allowImage = false,
  sendLabel,
  sending,
  onSend,
}: {
  placeholder: string;
  titlePlaceholder?: string;
  allowImage?: boolean;
  sendLabel: string;
  sending: boolean;
  /** Resolves when sent (the text, title and image are then cleared); rejects to keep them. */
  onSend: (text: string, title?: string, image?: PickedImage) => Promise<void>;
}) {
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [image, setImage] = useState<PickedImage | null>(null);
  const trimmed = text.trim();
  const canSend = !!trimmed && !sending;

  const send = async () => {
    if (!canSend) return;
    try {
      const cleanTitle = title.trim();
      await onSend(trimmed, titlePlaceholder && cleanTitle ? cleanTitle : undefined, image ?? undefined);
      setText('');
      setTitle('');
      setImage(null);
    } catch {
      // The caller tells the user; the text stays so they can try again.
    }
  };

  const pill = (
    <View style={styles.composer}>
      <Icon name="edit" size={20} color={Colors.primary} />
      <TextInput
        placeholder={placeholder}
        placeholderTextColor={Colors.placeholder}
        style={styles.input}
        value={text}
        onChangeText={setText}
        multiline
        maxLength={MAX_LENGTH}
        editable={!sending}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={sendLabel}
        accessibilityState={{ disabled: !canSend }}
        onPress={send}
        disabled={!canSend}
        style={({ pressed }) => [styles.send, !canSend && styles.sendDisabled, pressed && styles.pressed]}
      >
        {sending ? (
          <ActivityIndicator size="small" color={Colors.white} />
        ) : (
          <Icon name="send" size={19} color={Colors.white} strokeWidth={1.9} />
        )}
      </Pressable>
    </View>
  );

  if (!titlePlaceholder && !allowImage) return pill;
  return (
    <View style={styles.composerStack}>
      {titlePlaceholder ? (
        <TextInput
          placeholder={titlePlaceholder}
          placeholderTextColor={Colors.placeholder}
          style={styles.titleInput}
          value={title}
          onChangeText={setTitle}
          maxLength={MAX_TITLE_LENGTH}
          editable={!sending}
          returnKeyType="next"
        />
      ) : null}
      {pill}
      {allowImage ? (
        image ? (
          <View style={styles.attached}>
            <Image
              source={{ uri: image.uri }}
              style={styles.attachedImage}
              contentFit="cover"
              accessible
              accessibilityLabel="Imagen elegida"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quitar imagen"
              onPress={() => setImage(null)}
              disabled={sending}
              hitSlop={8}
              style={({ pressed }) => [styles.removeImage, pressed && styles.pressed]}
            >
              <Icon name="x" size={16} color={Colors.white} strokeWidth={2.2} />
            </Pressable>
          </View>
        ) : (
          <ImagePickerButton kind="post" label="Añadir imagen" onPicked={setImage} disabled={sending} />
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  avatarRing: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.goldLight,
    backgroundColor: Colors.white,
  },
  avatar: { overflow: 'hidden', backgroundColor: Colors.chip },
  avatarFill: { width: '100%', height: '100%' },
  avatarPreset: { position: 'absolute', width: '104%', height: '104%', left: '-1%', top: '-2%' },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
    paddingTop: 16,
    paddingBottom: 12,
    paddingHorizontal: 14,
  },
  corner: { position: 'absolute', top: 12, right: 14, opacity: 0.9 },
  top: { flexDirection: 'row', gap: 12 },
  body: { flex: 1, paddingRight: 28 },
  name: { fontFamily: Fonts.serifBold, fontSize: 18, color: Colors.primary },
  date: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.textMuted, marginTop: 1 },
  title: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.text, marginTop: 6 },
  content: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20, color: Colors.text, marginTop: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 22, marginTop: 12, paddingLeft: 74 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  count: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.text },
  postImage: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.md, marginTop: 12, backgroundColor: Colors.chip },
  attached: { alignSelf: 'center' },
  attachedImage: { width: 160, aspectRatio: 4 / 3, borderRadius: Radius.md, backgroundColor: Colors.chip },
  removeImage: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
  },
  spacer: { flex: 1 },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.card,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
    paddingLeft: 18,
    paddingRight: 6,
    paddingVertical: 6,
  },
  composerStack: { gap: 8 },
  titleInput: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 15,
    color: Colors.text,
    backgroundColor: Colors.card,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  input: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 15,
    color: Colors.text,
    maxHeight: 110,
    paddingVertical: 8,
  },
  send: {
    width: 56,
    height: 42,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: Shadows.raised,
  },
  sendDisabled: { opacity: 0.55 },
});
