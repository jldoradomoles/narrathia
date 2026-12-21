import { useCallback, useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useMyActiveChallenges } from '@/api/challenges';
import { levelStars, useMe, type Me } from '@/api/me';
import {
  BookmarkStat,
  LevelBars,
  LevelStar,
  OpenBookStat,
} from '@/components/art/ProfileArt';
import { GenreArt } from '@/components/art/GenreArt';
import { Icon } from '@/components/Icon';
import { ProfileBadges } from '@/components/ProfileBadges';
import { avatarSource, isRemoteAvatar } from '@/lib/avatars';
import { Screen } from '@/components/Screen';
import { BackButton, QuoteMark } from '@/components/ui';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

const openEditor = () => router.push('/perfil/editar');

export default function PerfilScreen() {
  return (
    <Screen>
      <View style={styles.topBar}>
        <BackButton variant="translucent" />
        <Image
          source={require('../../../assets/images/logo-wordmark.webp')}
          style={styles.wordmark}
          contentFit="contain"
          accessibilityLabel="Narrathia"
        />
        <Pressable accessibilityRole="button" onPress={openEditor} style={styles.editPill}>
          <Icon name="edit" size={13} color={Colors.white} strokeWidth={2} />
          <Text style={styles.editPillText}>Editar perfil</Text>
        </Pressable>
      </View>

      <ProfileBody />
    </Screen>
  );
}

function ProfileBody() {
  const me = useMe();

  // Coming back to the profile (e.g. after editing it) reloads it without hiding what is shown.
  const { refresh } = me;
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false; // the initial load already runs on mount
        return;
      }
      refresh();
    }, [refresh]),
  );

  if (me.state === 'loading') {
    return <ActivityIndicator color={Colors.primary} style={styles.profileStatus} accessibilityLabel="Cargando tu perfil" />;
  }
  if (me.state === 'error') {
    return (
      <View style={styles.profileStatus}>
        <Text style={styles.profileError}>No se pudo cargar tu perfil</Text>
        <Pressable
          accessibilityRole="button"
          onPress={me.reload}
          style={({ pressed }) => [styles.retryButton, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.retryText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  const { displayName, username, bio, avatarUrl, level, stats, favoriteGenres, role, bannedAt, banReason } = me.data;
  const stars = levelStars(level, stats.booksRead);

  return (
    <>
      <View style={styles.hero}>
        <View style={styles.avatar}>
          <View style={styles.avatarClip}>
            <Image
              source={avatarSource(avatarUrl)}
              style={isRemoteAvatar(avatarUrl) ? styles.avatarRemote : styles.avatarImage}
              contentFit="cover"
              accessible
              accessibilityLabel={`Avatar de ${displayName}`}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cambiar avatar"
            onPress={openEditor}
            style={styles.avatarEdit}
          >
            <Icon name="edit" size={12} color={Colors.white} strokeWidth={2.5} />
          </Pressable>
        </View>

        <View style={styles.identity}>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.handle}>{`@${username}`}</Text>

          <View style={[styles.whiteCard, styles.bio]}>
            <View style={styles.quote}>
              <QuoteMark />
            </View>
            <Text style={[styles.bioText, !bio && styles.bioPlaceholder]}>
              {bio || 'Añade aquí tu frase favorita'}
            </Text>
            <View style={styles.bioDeco}>
              <QuoteMark close />
            </View>
          </View>

          {level ? (
            <View style={[styles.whiteCard, styles.level]}>
              <LevelBars />
              <View>
                <Text style={styles.levelLabel}>Mi nivel de lectura</Text>
                <Text style={styles.levelName}>{level.name}</Text>
                <View style={styles.levelStars} accessible accessibilityLabel={`${stars} de 3 estrellas`}>
                  {[1, 2, 3].map((i) => (
                    <LevelStar key={i} on={i <= stars} />
                  ))}
                </View>
              </View>
            </View>
          ) : null}
        </View>
      </View>

      {bannedAt ? (
        <View style={[styles.whiteCard, styles.notice]} accessibilityRole="alert">
          <Text style={styles.noticeTitle}>Tu cuenta está en modo solo lectura</Text>
          <Text style={styles.noticeText}>
            {banReason
              ? `Puedes leer y registrar tus lecturas, pero no publicar. Motivo: ${banReason}`
              : 'Puedes leer y registrar tus lecturas, pero no publicar.'}
          </Text>
        </View>
      ) : null}

      <View style={[styles.whiteCard, styles.stats]}>
        <Stat art={<OpenBookStat />} value={stats.booksRead} label="libros leídos" />
        <View style={styles.statDivider} />
        <Stat art={<BookmarkStat />} value={stats.toRead} label="por leer" />
      </View>

      <View style={[styles.whiteCard, styles.badges]}>
        <PanelHeader icon="star" title="Mis insignias" />
        <View style={styles.panelBody}>
          <ProfileBadges />
        </View>
      </View>

      <View style={styles.columns}>
        <View style={[styles.whiteCard, styles.column]}>
          <PanelHeader icon="heart" title="Mis gustos literarios" />
          <View style={[styles.panelBody, styles.tastes]}>
            <FavoriteGenres genres={favoriteGenres} />
          </View>
        </View>

        <View style={[styles.whiteCard, styles.column]}>
          <PanelHeader icon="star" title="Mis retos" />
          <View style={[styles.panelBody, styles.challenges]}>
            <MyChallenges />
          </View>
        </View>
      </View>

      {role === 'admin' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Panel de administración"
          onPress={() => router.push('/perfil/admin')}
          style={({ pressed }) => [styles.whiteCard, styles.adminRow, pressed && { opacity: 0.7 }]}
        >
          <Icon name="sliders" size={18} color={Colors.primary} />
          <Text style={styles.adminText}>Panel de administración</Text>
          <Icon name="chevronRight" size={16} color={Colors.textSecondary} />
        </Pressable>
      ) : null}
    </>
  );
}

function Stat({ art, value, label }: { art: React.ReactNode; value: number; label: string }) {
  return (
    <View style={styles.stat}>
      {art}
      <View>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
    </View>
  );
}

function MyChallenges() {
  const result = useMyActiveChallenges();

  if (result.state === 'loading') {
    return <ActivityIndicator color={Colors.primary} style={styles.challengesStatus} accessibilityLabel="Cargando tus retos" />;
  }
  if (result.state === 'error') {
    return <Text style={[styles.challengesMessage, styles.challengesStatus]}>No se pudieron cargar tus retos</Text>;
  }
  if (result.data.items.length === 0) {
    return <Text style={[styles.challengesMessage, styles.challengesStatus]}>Aún no te has unido a ningún reto</Text>;
  }
  return result.data.items.map(({ id, progress, challenge }) => {
    const ratio = challenge.targetValue > 0 ? Math.min(progress / challenge.targetValue, 1) : 0;
    return (
      <View key={id} style={styles.challenge}>
        <Text style={styles.challengeTitle}>{challenge.title}</Text>
        <View style={styles.challengeTrack}>
          <View style={[styles.challengeFill, { width: `${ratio * 100}%` }]} />
        </View>
        <Text style={styles.challengeProgress}>{`${progress} / ${challenge.targetValue}`}</Text>
      </View>
    );
  });
}

/** The user's genres in a two-column grid (4–8 tiles), or an invitation to choose them. */
function FavoriteGenres({ genres }: { genres: Me['favoriteGenres'] }) {
  if (genres.length === 0) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={openEditor}
        style={({ pressed }) => [styles.chooseTastes, pressed && { opacity: 0.7 }]}
      >
        <Icon name="plus" size={16} color={Colors.primary} strokeWidth={2} />
        <Text style={styles.chooseTastesText}>Elige tus gustos</Text>
      </Pressable>
    );
  }
  return (
    <>
      {genres.map((g) => (
        <View key={g.slug} style={styles.taste}>
          <GenreArt genre={g.slug} />
          <View style={styles.tasteFooter}>
            <Icon name="book" size={11} color={Colors.primary} />
            <Text style={styles.tasteLabel}>{g.name}</Text>
          </View>
        </View>
      ))}
    </>
  );
}

function PanelHeader({ icon, title }: { icon: 'heart' | 'star'; title: string }) {
  return (
    <LinearGradient colors={[Colors.primary, Colors.primaryLight]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.panelHeader}>
      <Icon name={icon} size={13} color={Colors.white} filled strokeWidth={2} />
      <View style={styles.flex}>
        <Text style={styles.panelTitle}>{title}</Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: {
    height: 52,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wordmark: { width: 132, height: 44 },
  editPill: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 17,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    boxShadow: Shadows.raised,
  },
  editPillText: { fontFamily: Fonts.sansSemiBold, fontSize: 11, color: Colors.white },
  hero: { paddingHorizontal: 14, paddingTop: 4, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  avatar: { width: 112, height: 112 },
  avatarClip: { width: 112, height: 112, borderRadius: 56, overflow: 'hidden' },
  // The PNG's gold ring sits off-centre with black outside it, so scale and shift it until the clip lands on the gold.
  avatarImage: { position: 'absolute', width: 118.6, height: 118.6, left: -1.5, top: -1.9 },
  avatarRemote: { width: '100%', height: '100%' },
  avatarEdit: {
    position: 'absolute',
    bottom: 6,
    right: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    borderWidth: 2,
    borderColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: Shadows.raised,
  },
  identity: { flex: 1, minWidth: 0, paddingTop: 6 },
  name: { fontFamily: Fonts.serifBold, fontSize: 21, color: Colors.text },
  handle: { fontFamily: Fonts.sans, fontSize: 11.5, color: Colors.textMuted, marginTop: 1 },
  whiteCard: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
  },
  bio: { marginTop: 7, paddingVertical: 8, paddingLeft: 10, paddingRight: 30 },
  quote: { position: 'absolute', top: 7, left: 7 },
  bioText: { fontFamily: Fonts.sansItalic, fontSize: 11, lineHeight: 16.5, color: Colors.textBody, paddingLeft: 16 },
  bioPlaceholder: { color: Colors.textMuted },
  bioDeco: { position: 'absolute', right: 7, bottom: 6, flexDirection: 'row', alignItems: 'center', gap: 3 },
  level: { marginTop: 6, paddingHorizontal: 10, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 8 },
  levelLabel: { fontFamily: Fonts.sans, fontSize: 10, color: Colors.textMuted },
  levelName: { fontFamily: Fonts.serifBold, fontSize: 13, color: Colors.primary },
  levelStars: { flexDirection: 'row', gap: 2, marginTop: 2 },
  stats: {
    marginHorizontal: 14,
    marginTop: 10,
    borderRadius: Radius.lg,
    paddingVertical: 11,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  // Both halves share the width equally so the divider sits exactly in the middle.
  stat: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  statValue: { fontFamily: Fonts.serifBold, fontSize: 24, lineHeight: 28, color: Colors.text },
  statLabel: { fontFamily: Fonts.sans, fontSize: 10, color: Colors.textMuted },
  statDivider: { width: 1, height: 40, backgroundColor: Colors.divider },
  badges: { marginHorizontal: 14, marginTop: 10, borderRadius: Radius.lg, overflow: 'hidden' },
  columns: { marginHorizontal: 14, marginTop: 10, flexDirection: 'row', gap: 10 },
  notice: { marginHorizontal: 14, marginTop: 10, padding: 12, gap: 4, borderColor: Colors.primary },
  noticeTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  noticeText: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.text },
  adminRow: { marginHorizontal: 14, marginTop: 10, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  adminText: { flex: 1, fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.text },
  column: { flex: 1, borderRadius: Radius.lg, overflow: 'hidden' },
  // The wine header runs under the body, whose rounded top corners overlap it like a tab.
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingTop: 9,
    paddingBottom: 9 + Radius.md,
  },
  panelBody: {
    flexGrow: 1,
    marginTop: -Radius.md,
    backgroundColor: Colors.card,
    borderTopLeftRadius: Radius.md,
    borderTopRightRadius: Radius.md,
  },
  panelTitle: { fontFamily: Fonts.sansBold, fontSize: 10.5, lineHeight: 14, color: Colors.white },
  tastes: { padding: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  // The genre cards of Mi biblioteca, at the size of the panel.
  taste: {
    width: '47%',
    flexGrow: 1,
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
  },
  tasteFooter: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 6 },
  chooseTastes: {
    flex: 1,
    minHeight: 120,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 9,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.chipBorderStrong,
  },
  chooseTastesText: { fontFamily: Fonts.sansSemiBold, fontSize: 12, color: Colors.primary, textAlign: 'center' },
  tasteLabel: { flexShrink: 1, fontFamily: Fonts.sansMedium, fontSize: 10, lineHeight: 12, color: Colors.text },
  profileStatus: { marginTop: 40, alignItems: 'center', gap: 12 },
  profileError: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.textMuted },
  retryButton: {
    height: 36,
    paddingHorizontal: 18,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    boxShadow: Shadows.raised,
  },
  retryText: { fontFamily: Fonts.sansSemiBold, fontSize: 12, color: Colors.white },
  challenges: { padding: 8, gap: 9 },
  challengesStatus: { marginVertical: 12 },
  challengesMessage: { fontFamily: Fonts.sansItalic, fontSize: 10.5, lineHeight: 14, color: Colors.textMuted, textAlign: 'center' },
  challenge: { gap: 4 },
  challengeTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 11, lineHeight: 14, color: Colors.text },
  challengeTrack: { height: 5, borderRadius: Radius.pill, backgroundColor: Colors.divider, overflow: 'hidden' },
  challengeFill: { height: '100%', borderRadius: Radius.pill, backgroundColor: Colors.primary },
  challengeProgress: { fontFamily: Fonts.sans, fontSize: 10, color: Colors.textMuted },
});
