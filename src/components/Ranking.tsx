import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRanking, type RankedReader, type RankingScope } from '@/api/challenges';
import { Crown, NarraCoin } from '@/components/art/ChallengeArt';
import { Icon } from '@/components/Icon';
import { Chip } from '@/components/ui';
import { avatarSource, isRemoteAvatar } from '@/lib/avatars';
import { formatCount } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

const SCOPES: { value: RankingScope; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'group', label: 'Mi grupo' },
  { value: 'monthly', label: 'Mensual' },
];

/** How Narras are earned; keep in step with NARRAS_PER_BOOK and NARRAS_PER_ACTIVE_DAY in api/_challenges.ts. */
const HOW_TO_EARN = [
  'Cada reto que completas: las Narras que indica',
  'Cada libro que terminas: +1',
  'Cada día que escribes en el foro o en tus clubs: +1',
];

const MEDALS = {
  1: { ring: '#E8B83E', badge: '#E8B83E', crown: 'gold' },
  2: { ring: '#BFC3CC', badge: '#9EA3AE', crown: 'silver' },
  3: { ring: '#D49A5E', badge: '#C9824A', crown: 'bronze' },
} as const;

/** The Narras ranking: podium, the rest and how to earn Narras. `header` goes on top. */
export function Ranking({ header }: { header: ReactNode }) {
  const [scope, setScope] = useState<RankingScope>('general');
  const ranking = useRanking(scope);
  useRefreshOnFocus(ranking.refresh);

  return (
    <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
      {header}
      <View style={styles.chips}>
        {SCOPES.map((s) => (
          <Chip key={s.value} label={s.label} active={scope === s.value} onPress={() => setScope(s.value)} />
        ))}
      </View>
      <View style={styles.pad}>
        {ranking.state === 'loading' ? (
          <ActivityIndicator color={Colors.primary} style={styles.status} accessibilityLabel="Cargando el ranking" />
        ) : ranking.state === 'error' ? (
          <View style={styles.status}>
            <Text style={styles.statusText}>No se pudo cargar el ranking</Text>
            <Pressable accessibilityRole="button" onPress={ranking.reload} hitSlop={8}>
              <Text style={styles.retryText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : (
          <Standings
            readers={ranking.data.items.map((r) => ({ ...r, value: r.narras }))}
            unit="narras"
            empty="Aún nadie ha ganado Narras aquí"
          />
        )}
        <HowToEarn />
      </View>
    </ScrollView>
  );
}

/** A reader in a podium-and-rows standing; `value` is their Narras or books. */
export type StandingReader = Pick<RankedReader, 'rank' | 'id' | 'username' | 'displayName' | 'avatarUrl' | 'isMe'> & {
  value: number;
};

type Unit = 'narras' | 'books';

/** Podium for the first three and rows for the rest; `empty` shows when nobody has anything yet. */
export function Standings({ readers, unit, empty }: { readers: StandingReader[]; unit: Unit; empty: string }) {
  if (readers.every((r) => r.value === 0)) {
    return <Text style={[styles.statusText, styles.status]}>{empty}</Text>;
  }
  const podium = readers.filter((r) => r.rank <= 3);
  const rest = readers.filter((r) => r.rank > 3);
  return (
    <>
      <View style={styles.podium}>
        {[2, 1, 3].map((rank) => {
          const reader = podium.find((r) => r.rank === rank);
          return reader ? <PodiumPlace key={rank} reader={reader} unit={unit} /> : <View key={rank} style={styles.place} />;
        })}
      </View>
      {rest.length > 0 ? (
        <View style={styles.rows}>
          {rest.map((r, i) => (
            <View key={r.id}>
              {i > 0 && r.rank > rest[i - 1].rank + 1 ? <Text style={styles.gap}>···</Text> : null}
              <RankRow reader={r} unit={unit} />
            </View>
          ))}
        </View>
      ) : null}
    </>
  );
}

function Avatar({ reader, size, ring }: { reader: StandingReader; size: number; ring: string }) {
  return (
    <View style={[styles.avatarRing, { width: size + 8, height: size + 8, borderRadius: (size + 8) / 2, borderColor: ring }]}>
      <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
        <Image
          source={avatarSource(reader.avatarUrl)}
          style={isRemoteAvatar(reader.avatarUrl) ? styles.avatarFill : styles.avatarPreset}
          contentFit="cover"
          accessible
          accessibilityLabel={`Avatar de ${reader.displayName}`}
        />
      </View>
    </View>
  );
}

function Narras({ value, big }: { value: number; big?: boolean }) {
  return (
    <View style={styles.narras}>
      <NarraCoin size={big ? 22 : 24} />
      <Text style={[styles.narrasText, big && styles.narrasBig]}>{formatCount(value)}</Text>
    </View>
  );
}

/** Narras with their coin, or «N libros». */
function Score({ reader, unit, big }: { reader: StandingReader; unit: Unit; big?: boolean }) {
  if (unit === 'narras') return <Narras value={reader.value} big={big} />;
  return (
    <Text style={[styles.booksText, big && styles.narrasBig]}>
      {`${formatCount(reader.value)} ${reader.value === 1 ? 'libro' : 'libros'}`}
    </Text>
  );
}

function PodiumPlace({ reader, unit }: { reader: StandingReader; unit: Unit }) {
  const medal = MEDALS[reader.rank as 1 | 2 | 3];
  const first = reader.rank === 1;
  return (
    <View style={[styles.place, first && styles.first]}>
      <Crown size={first ? 40 : 30} tone={medal.crown} />
      <Avatar reader={reader} size={first ? 78 : 62} ring={medal.ring} />
      <View style={[styles.medal, { backgroundColor: medal.badge }]}>
        <Text style={styles.medalText}>{reader.rank}</Text>
      </View>
      <View style={[styles.podiumCard, reader.isMe && styles.me]}>
        <Text numberOfLines={1} style={styles.podiumName}>
          {reader.displayName}
        </Text>
        <Score reader={reader} unit={unit} big />
      </View>
    </View>
  );
}

function RankRow({ reader, unit }: { reader: StandingReader; unit: Unit }) {
  return (
    <View style={[styles.row, reader.isMe && styles.me]}>
      <View style={styles.rank}>
        <Text style={styles.rankText}>{reader.rank}</Text>
      </View>
      <Avatar reader={reader} size={36} ring={Colors.goldLight} />
      <Text numberOfLines={1} style={styles.rowName}>
        {reader.displayName}
      </Text>
      <Score reader={reader} unit={unit} />
    </View>
  );
}

function HowToEarn() {
  const [open, setOpen] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen((o) => !o)}
      style={({ pressed }) => [styles.info, pressed && styles.pressed]}
    >
      <View style={styles.infoTop}>
        <NarraCoin size={56} />
        <View style={styles.infoBody}>
          <Text style={styles.infoTitle}>¿Cómo consigo Narras?</Text>
          <Text style={styles.infoText}>Lee, completa retos, participa en el club y suma puntos en la comunidad.</Text>
        </View>
        <Icon name={open ? 'x' : 'chevronRight'} size={20} color={Colors.primary} strokeWidth={2} />
      </View>
      {open ? (
        <View style={styles.rules}>
          {HOW_TO_EARN.map((rule) => (
            <View key={rule} style={styles.ruleRow}>
              <NarraCoin size={14} />
              <Text style={styles.rule}>{rule}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * Playfair Display (bold and semibold) draws old-style figures by default (3, 4 and 5 drop below the line, 6 rises), and its line box
 * keeps more room above the letters than below. To centre a number in its circle: lining figures, no extra font
 * padding on Android, and a lift of the 6 % of the size the cap-height figures sit below the middle of the box.
 * The same centres the Narras beside their coin.
 */
function centredDigits(fontSize: number) {
  return {
    fontSize,
    fontVariant: ['lining-nums' as const],
    includeFontPadding: false,
    transform: [{ translateY: -fontSize * 0.06 }],
  };
}

const styles = StyleSheet.create({
  list: { paddingBottom: 28 },
  pad: { paddingHorizontal: 20 },
  chips: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingHorizontal: 20, paddingBottom: 14 },
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 18 },
  place: { flex: 1, alignItems: 'center' },
  first: { marginBottom: 16 },
  medal: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -16,
    borderWidth: 2,
    borderColor: Colors.white,
    boxShadow: Shadows.card,
  },
  medalText: { ...centredDigits(15), fontFamily: Fonts.serifBold, color: Colors.white },
  podiumCard: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    paddingVertical: 8,
    paddingHorizontal: 6,
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
  },
  podiumName: { fontFamily: Fonts.serifSemiBold, fontSize: 15, color: Colors.text },
  avatarRing: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, backgroundColor: Colors.white },
  avatar: { overflow: 'hidden', backgroundColor: Colors.chip },
  avatarFill: { width: '100%', height: '100%' },
  avatarPreset: { position: 'absolute', width: '104%', height: '104%', left: '-1%', top: '-2%' },
  narras: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  narrasText: { ...centredDigits(17), fontFamily: Fonts.serifSemiBold, color: Colors.text },
  narrasBig: centredDigits(16),
  booksText: { ...centredDigits(15), fontFamily: Fonts.serifSemiBold, color: Colors.text },
  rows: { gap: 10, marginBottom: 20 },
  gap: { textAlign: 'center', fontFamily: Fonts.sansBold, fontSize: 16, color: Colors.textFaint, marginBottom: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
  },
  me: { borderColor: Colors.primary, borderWidth: 1.5 },
  rank: { width: 30, height: 30, borderRadius: 15, backgroundColor: Colors.chip, alignItems: 'center', justifyContent: 'center' },
  rankText: { ...centredDigits(15), fontFamily: Fonts.serifBold, color: Colors.primary },
  rowName: { flex: 1, fontFamily: Fonts.serifSemiBold, fontSize: 17, color: Colors.text },
  info: {
    padding: 14,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.goldLight,
    boxShadow: Shadows.card,
  },
  infoTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoBody: { flex: 1, gap: 4 },
  infoTitle: { fontFamily: Fonts.serifBold, fontSize: 18, color: Colors.primary },
  infoText: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 18, color: Colors.textBody },
  rules: { marginTop: 12, gap: 6, paddingLeft: 4 },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rule: { flex: 1, fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20, color: Colors.text },
  status: { paddingVertical: 16, alignItems: 'center', gap: 6 },
  statusText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted, textAlign: 'center' },
  retryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  pressed: { opacity: 0.85 },
});
