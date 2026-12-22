import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useBadges, type BadgeKey } from '@/api/badges';
import type { BoardChallenge } from '@/api/challenges';
import { CHALLENGE_IMAGES, Crown } from '@/components/art/ChallengeArt';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius } from '@/theme';

const BADGES: { key: BadgeKey; name: string; hint: string }[] = [
  { key: 'gran-lector', name: 'Gran lector', hint: 'Gana el reto anual' },
  { key: 'explorador', name: 'Explorador', hint: 'Completa «Explorador de géneros»' },
  { key: 'critico', name: 'Crítico', hint: 'Completa «Crítico literario»' },
];

const timesLabel = (count: number) =>
  count === 0 ? 'por conseguir' : count === 1 ? 'conseguida' : `conseguida ${count} veces`;

/** The type of the challenge that gives each badge; only one challenge of the board has it. */
const CHALLENGE_TYPE: Partial<Record<BadgeKey, string>> = { explorador: 'new_genre', critico: 'reviews_count' };

/** Opens the challenge that gives a badge, or the Retos tab while the board is not loaded. */
function openChallenge(key: BadgeKey, challenges: BoardChallenge[]) {
  const challengeId = challenges.find((c) => c.type === CHALLENGE_TYPE[key])?.id;
  if (key === 'gran-lector') router.push({ pathname: '/retos/anual', params: { fromTab: 'perfil' } });
  else if (challengeId) router.push({ pathname: '/retos/[id]', params: { id: challengeId, fromTab: 'perfil' } });
  else router.navigate('/retos');
}

/** The badges of the profile: the earned ones in colour, with how many times; the missing ones faded, with how to get them. Each one opens its challenge. */
export function ProfileBadges({ challenges }: { challenges: BoardChallenge[] }) {
  const badges = useBadges();
  useRefreshOnFocus(badges.refresh);

  if (badges.state === 'loading') {
    return <ActivityIndicator color={Colors.primary} style={styles.status} accessibilityLabel="Cargando tus insignias" />;
  }
  if (badges.state === 'error') {
    return (
      <View style={styles.status}>
        <Text style={styles.message}>No se pudieron cargar tus insignias</Text>
        <Pressable accessibilityRole="button" onPress={badges.reload} hitSlop={8}>
          <Text style={styles.retry}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={styles.row}>
      {BADGES.map(({ key, name, hint }) => {
        const count = badges.data.items.find((b) => b.key === key)?.count ?? 0;
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={`${name}, ${timesLabel(count)}`}
            onPress={() => openChallenge(key, challenges)}
            style={({ pressed }) => [styles.badge, count === 0 && styles.badgeMissing, pressed && { opacity: 0.7 }]}
          >
            <View style={[styles.art, count === 0 && styles.artMissing]}>
              <BadgeArt badge={key} />
            </View>
            <Text style={[styles.name, count === 0 && styles.nameMissing]}>{name}</Text>
            {count === 0 ? <Text style={styles.hint}>{hint}</Text> : null}
            {count > 1 ? <Text style={styles.times}>{`×${count}`}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function BadgeArt({ badge }: { badge: BadgeKey }) {
  if (badge === 'gran-lector') return <Crown size={42} />;
  return (
    <Image
      source={badge === 'explorador' ? CHALLENGE_IMAGES.compass : CHALLENGE_IMAGES.quill}
      style={styles.image}
      contentFit="contain"
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, padding: 10 },
  badge: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.goldLight,
    backgroundColor: Colors.chip,
  },
  badgeMissing: { borderColor: Colors.cardBorder, backgroundColor: Colors.card },
  art: { height: 46, alignItems: 'center', justifyContent: 'center' },
  // expo-image has no greyscale: a faint drawing on a plain tile reads as not earned yet.
  artMissing: { opacity: 0.25 },
  image: { width: 46, height: 46 },
  name: { fontFamily: Fonts.serifBold, fontSize: 14, color: Colors.primary, textAlign: 'center' },
  nameMissing: { color: Colors.textMuted },
  hint: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 18, color: Colors.textMuted, textAlign: 'center' },
  times: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.textSecondary },
  status: { paddingVertical: 14, alignItems: 'center', gap: 6 },
  message: { fontFamily: Fonts.sansItalic, fontSize: 14, color: Colors.textMuted, textAlign: 'center' },
  retry: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
});
