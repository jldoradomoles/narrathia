import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '@clerk/expo';
import {
  AvatarPortrait,
  BookmarkStat,
  FAVOURITE_EDGE,
  FavouriteCover,
  FeatherHeart,
  LaurelSprig,
  LevelBars,
  LevelStar,
  OpenBookStat,
  QuoteMark,
  TASTES,
  TasteIcon,
  Wreath,
} from '@/components/art/ProfileArt';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { BackButton } from '@/components/ui';
import { PROFILE } from '@/data/sample';
import { Colors, Fonts, shadow } from '@/theme';

export default function PerfilScreen() {
  const { signOut } = useAuth();

  return (
    <Screen variant="hero">
      <View style={styles.topBar}>
        <BackButton variant="translucent" />
        <Image
          source={require('../../../assets/images/logo-wordmark.webp')}
          style={styles.wordmark}
          contentFit="contain"
          accessibilityLabel="Narrathia"
        />
        <Pressable accessibilityRole="button" style={styles.editPill}>
          <Icon name="edit" size={13} color={Colors.white} strokeWidth={2} />
          <Text style={styles.editPillText}>Editar perfil</Text>
        </Pressable>
      </View>

      <View style={styles.titleRow}>
        <Icon name="user" size={17} color={Colors.primary} />
        <Text accessibilityRole="header" style={styles.title}>
          Mi perfil
        </Text>
      </View>

      <View style={styles.hero}>
        <View style={styles.avatar}>
          <Wreath />
          <View style={styles.portrait} accessible accessibilityLabel={`Avatar de ${PROFILE.name}`}>
            <AvatarPortrait />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Cambiar avatar" style={styles.avatarEdit}>
            <Icon name="edit" size={12} color={Colors.white} strokeWidth={2.5} />
          </Pressable>
        </View>

        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{PROFILE.name}</Text>
            <Icon name="edit" size={14} color={Colors.primary} strokeWidth={2} />
          </View>
          <Text style={styles.handle}>{PROFILE.handle}</Text>

          <View style={[styles.whiteCard, styles.bio]}>
            <View style={styles.quote}>
              <QuoteMark />
            </View>
            <Text style={styles.bioText}>{PROFILE.bio}</Text>
            <View style={styles.bioDeco}>
              <FeatherHeart />
            </View>
          </View>

          <View style={[styles.whiteCard, styles.level]}>
            <LevelBars />
            <View>
              <Text style={styles.levelLabel}>Mi nivel de lectora</Text>
              <Text style={styles.levelName}>{PROFILE.level}</Text>
              <View style={styles.levelStars}>
                {[1, 2, 3].map((i) => (
                  <LevelStar key={i} on={i <= PROFILE.levelStars} />
                ))}
              </View>
            </View>
          </View>
        </View>
      </View>

      <View style={[styles.whiteCard, styles.stats]}>
        <LaurelSprig />
        <Stat art={<OpenBookStat />} value={PROFILE.booksRead} label="libros leídos" />
        <View style={styles.statDivider} />
        <Stat art={<BookmarkStat />} value={PROFILE.toRead} label="por leer" />
        <LaurelSprig flipped />
      </View>

      <Pressable
        onPress={() => signOut()}
        style={({ pressed }) => [styles.signOutButton, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
      >
        <Text style={styles.signOutText}>Cerrar sesión</Text>
      </Pressable>

      <View style={styles.columns}>
        <View style={[styles.whiteCard, styles.column]}>
          <PanelHeader icon="heart" title="Mis gustos literarios" />
          <View style={styles.tastes}>
            {TASTES.map((t) => (
              <View key={t.label} style={[styles.taste, { backgroundColor: t.bg }]}>
                <TasteIcon icon={t.icon} />
                <Text style={styles.tasteLabel}>{t.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.whiteCard, styles.column]}>
          <PanelHeader icon="bookmark" title="Mis libros inolvidables" subtitle="(para volver a leer)" />
          <View style={styles.favourites}>
            {PROFILE.favourites.map((f) => (
              <View key={f.author} style={styles.favourite}>
                <View style={[styles.favCover, { borderLeftColor: FAVOURITE_EDGE[f.art] }]}>
                  <FavouriteCover art={f.art} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.favTitle}>{f.title}</Text>
                  <Text style={styles.favAuthor}>{f.author}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
    </Screen>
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

function PanelHeader({ icon, title, subtitle }: { icon: 'heart' | 'bookmark'; title: string; subtitle?: string }) {
  return (
    <LinearGradient colors={[Colors.primary, Colors.primaryLight]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.panelHeader}>
      <Icon name={icon} size={13} color={Colors.white} filled />
      <View style={styles.flex}>
        <Text style={styles.panelTitle}>{title}</Text>
        {subtitle ? <Text style={styles.panelSubtitle}>{subtitle}</Text> : null}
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
    boxShadow: shadow(0.3, 2, 8),
  },
  editPillText: { fontFamily: Fonts.sansSemiBold, fontSize: 11, color: Colors.white },
  titleRow: {
    paddingTop: 4,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  title: { fontFamily: Fonts.serifBold, fontSize: 19, color: Colors.primary },
  hero: { paddingHorizontal: 14, paddingTop: 4, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  avatar: { width: 112, height: 112 },
  portrait: { position: 'absolute', top: 6, left: 6, width: 100, height: 100, borderRadius: 50, overflow: 'hidden' },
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
    boxShadow: shadow(0.3, 1, 4),
  },
  identity: { flex: 1, minWidth: 0, paddingTop: 6 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontFamily: Fonts.serifBold, fontSize: 21, color: Colors.text },
  handle: { fontFamily: Fonts.sans, fontSize: 11.5, color: Colors.textMuted, marginTop: 1 },
  whiteCard: { backgroundColor: Colors.white, borderRadius: 12, boxShadow: shadow(0.07, 1, 6) },
  bio: { marginTop: 7, paddingVertical: 8, paddingLeft: 10, paddingRight: 30 },
  quote: { position: 'absolute', top: 7, left: 7 },
  bioText: { fontFamily: Fonts.sansItalic, fontSize: 11, lineHeight: 16.5, color: Colors.textBody, paddingLeft: 10 },
  bioDeco: { position: 'absolute', right: 7, bottom: 6, flexDirection: 'row', alignItems: 'center', gap: 3 },
  level: { marginTop: 6, paddingHorizontal: 10, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 8 },
  levelLabel: { fontFamily: Fonts.sans, fontSize: 10, color: Colors.textMuted },
  levelName: { fontFamily: Fonts.serifBold, fontSize: 13, color: Colors.primary },
  levelStars: { flexDirection: 'row', gap: 2, marginTop: 2 },
  stats: {
    marginHorizontal: 14,
    marginTop: 10,
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  statValue: { fontFamily: Fonts.serifBold, fontSize: 24, lineHeight: 28, color: Colors.text },
  statLabel: { fontFamily: Fonts.sans, fontSize: 10, color: Colors.textMuted },
  statDivider: { width: 1, height: 40, backgroundColor: Colors.divider },
  columns: { marginHorizontal: 14, marginTop: 10, flexDirection: 'row', gap: 10 },
  column: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 9 },
  panelTitle: { fontFamily: Fonts.sansBold, fontSize: 10.5, lineHeight: 14, color: Colors.white },
  panelSubtitle: { fontFamily: Fonts.sans, fontSize: 10, color: 'rgba(255,255,255,0.85)' },
  tastes: { padding: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  taste: {
    width: '47%',
    flexGrow: 1,
    borderRadius: 9,
    paddingVertical: 7,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 4,
  },
  tasteLabel: { fontFamily: Fonts.sans, fontSize: 10, lineHeight: 12, color: Colors.textBody, textAlign: 'center' },
  favourites: { padding: 8, gap: 7 },
  favourite: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  favCover: {
    width: 44,
    height: 62,
    borderRadius: 5,
    overflow: 'hidden',
    borderLeftWidth: 3,
    boxShadow: shadow(0.15, 2, 6),
  },
  favTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 11, lineHeight: 14, color: Colors.text },
  favAuthor: { fontFamily: Fonts.sans, fontSize: 10, color: Colors.textMuted, marginTop: 2 },
  signOutButton: {
    marginHorizontal: 14,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  signOutText: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.textMuted },
});
