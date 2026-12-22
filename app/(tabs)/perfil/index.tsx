import { useCallback, useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useChallengeBoard } from '@/api/challenges';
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
import { ProfileChallenges } from '@/components/ProfileChallenges';
import { avatarSource, isRemoteAvatar } from '@/lib/avatars';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Screen } from '@/components/Screen';
import { BackButton, QuoteMark } from '@/components/ui';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

const openEditor = () => router.push('/perfil/editar');

export default function PerfilScreen() {
  return (
    <Screen>
      <View style={styles.topBar}>
        <BackButton variant="translucent" />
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
  // Shared by «Mis insignias», which opens the challenge of each badge, and «Mis retos».
  const board = useChallengeBoard();
  useRefreshOnFocus(board.refresh);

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
      <View testID="profile-hero" style={styles.hero}>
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

        <Text style={styles.name}>{displayName}</Text>
        <Text style={styles.handle}>{`@${username}`}</Text>

        <View testID="profile-bio" style={[styles.whiteCard, styles.bio]}>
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
          <View testID="profile-level" style={[styles.whiteCard, styles.level]}>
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
        <Stat art={<OpenBookStat />} value={stats.booksRead} label="Leídos" color={Colors.primary} tint={Colors.primaryTint} />
        <Stat art={<BookmarkStat />} value={stats.toRead} label="Pendientes" color={Colors.blueDark} tint={Colors.blueTint} />
      </View>

      <View testID="profile-badges" style={[styles.whiteCard, styles.panel]}>
        <PanelHeader icon="medal" title="Mis insignias" color={Colors.gold} />
        <View style={styles.panelBody}>
          <ProfileBadges challenges={board.state === 'ready' ? board.data.items : []} />
        </View>
      </View>

      <View testID="profile-tastes" style={[styles.whiteCard, styles.panel]}>
        <PanelHeader icon="heart" title="Mis gustos literarios" color={Colors.primary} />
        <View style={[styles.panelBody, styles.tastes]}>
          <FavoriteGenres genres={favoriteGenres} />
        </View>
      </View>

      <View testID="profile-challenges" style={[styles.whiteCard, styles.panel]}>
        <PanelHeader icon="star" title="Mis retos" color={Colors.gold} />
        <View style={styles.panelBody}>
          <ProfileChallenges board={board} />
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

/** A tinted tile with an icon, a number and what it counts. */
function Stat({ art, value, label, color, tint }: { art: React.ReactNode; value: number; label: string; color: string; tint: string }) {
  return (
    <View accessible accessibilityLabel={`${value} ${label.toLowerCase()}`} style={[styles.stat, { backgroundColor: tint }]}>
      {art}
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/** The user's genres in a three-column grid (4–8 tiles), or an invitation to choose them. */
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
            {/* A long single word («Contemporánea») shrinks to fit instead of breaking in the middle. */}
            <Text numberOfLines={g.name.includes(' ') ? 2 : 1} adjustsFontSizeToFit style={styles.tasteLabel}>
              {g.name}
            </Text>
          </View>
        </View>
      ))}
    </>
  );
}

/** The wine header of a panel. Its icon is drawn in `color` on an ivory disc, to stand out on the wine. */
function PanelHeader({ icon, title, color }: { icon: 'heart' | 'star' | 'medal'; title: string; color: string }) {
  return (
    <LinearGradient colors={[Colors.primary, Colors.primaryLight]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.panelHeader}>
      <View testID={`panel-icon-${icon}`} style={styles.panelIcon}>
        <Icon name={icon} size={14} color={color} filled strokeWidth={2} />
      </View>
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
  editPillText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.white },
  hero: { paddingHorizontal: 14, paddingTop: 8, alignItems: 'center' },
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
  name: { fontFamily: Fonts.serifBold, fontSize: 21, color: Colors.text, marginTop: 8, textAlign: 'center' },
  handle: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted, marginTop: 1 },
  whiteCard: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
  },
  bio: { alignSelf: 'stretch', marginTop: 10, paddingVertical: 10, paddingLeft: 10, paddingRight: 30 },
  quote: { position: 'absolute', top: 7, left: 7 },
  bioText: { fontFamily: Fonts.sansItalic, fontSize: 14, lineHeight: 20, color: Colors.textBody, paddingLeft: 16 },
  bioPlaceholder: { color: Colors.textMuted },
  bioDeco: { position: 'absolute', right: 7, bottom: 6, flexDirection: 'row', alignItems: 'center', gap: 3 },
  level: { alignSelf: 'stretch', marginTop: 10, paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  levelLabel: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted },
  levelName: { fontFamily: Fonts.serifBold, fontSize: 14, color: Colors.primary },
  levelStars: { flexDirection: 'row', gap: 2, marginTop: 2 },
  stats: {
    marginHorizontal: 14,
    marginTop: 10,
    borderRadius: Radius.lg,
    padding: 10,
    flexDirection: 'row',
    gap: 10,
  },
  stat: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 14, paddingHorizontal: 8, borderRadius: Radius.md },
  statValue: { fontFamily: Fonts.sansBold, fontSize: 28, lineHeight: 34 },
  statLabel: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.textSecondary },
  panel: { marginHorizontal: 14, marginTop: 10, borderRadius: Radius.lg, overflow: 'hidden' },
  notice: { marginHorizontal: 14, marginTop: 10, padding: 12, gap: 4, borderColor: Colors.primary },
  noticeTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  noticeText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.text },
  adminRow: { marginHorizontal: 14, marginTop: 10, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  adminText: { flex: 1, fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.text },
  // The wine header runs under the body, whose rounded top corners overlap it like a tab.
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 40 + Radius.md,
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
  panelIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background, // ivory
  },
  panelTitle: { fontFamily: Fonts.sansBold, fontSize: 14, lineHeight: 18, color: Colors.white },
  tastes: { padding: 10, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  // The genre cards of Mi biblioteca, at the size of the panel.
  taste: {
    width: '31%',
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
  },
  tasteFooter: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 2, paddingVertical: 6 },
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
  chooseTastesText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary, textAlign: 'center' },
  tasteLabel: { fontFamily: Fonts.sansMedium, fontSize: 14, lineHeight: 17, color: Colors.text, textAlign: 'center' },
  profileStatus: { marginTop: 40, alignItems: 'center', gap: 12 },
  profileError: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted },
  retryButton: {
    height: 36,
    paddingHorizontal: 18,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    boxShadow: Shadows.raised,
  },
  retryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.white },
});
