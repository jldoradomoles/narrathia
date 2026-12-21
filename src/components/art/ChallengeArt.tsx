import { Image, type ImageSource } from 'expo-image';
import Svg, { G, Path, Rect } from 'react-native-svg';
import type { NarraTier } from '@/api/challenges';
import { Colors } from '@/theme';

// Illustrations of the Retos tab. The fallback drawing is drawn on a 72 × 72 box.

const WINE = Colors.primary;
const GOLD = Colors.gold;
const NAVY = '#3E4E78';
const PAPER = '#F6ECDC';

/** The stack of books drawn for a challenge without a picture. */
const FALLBACK_ART = (
  <G>
    <Rect x={8} y={46} width={52} height={14} rx={2} fill={WINE} />
    <Rect x={8} y={51} width={52} height={3} fill={GOLD} />
    <Rect x={12} y={32} width={48} height={14} rx={2} fill={NAVY} />
    <Rect x={12} y={37} width={48} height={3} fill={GOLD} />
    <Rect x={6} y={18} width={50} height={14} rx={2} fill={WINE} />
    <Rect x={6} y={23} width={50} height={3} fill={GOLD} />
    <Path d="M56 18h4v14h-4zM60 32h3v14h-3zM60 46h4v14h-4z" fill={PAPER} />
  </G>
);

/** Pictures of the challenges (references/iconos/retos), by art key; manga is the one of its genre. */
export const CHALLENGE_IMAGES: Record<string, ImageSource> = {
  books: require('../../../assets/images/challenges/books.webp'),
  globe: require('../../../assets/images/challenges/globe.webp'),
  clapper: require('../../../assets/images/challenges/clapper.webp'),
  laurel: require('../../../assets/images/challenges/laurel.webp'),
  stack: require('../../../assets/images/challenges/stack.webp'),
  pages: require('../../../assets/images/challenges/pages.webp'),
  compass: require('../../../assets/images/challenges/compass.webp'),
  quill: require('../../../assets/images/challenges/quill.webp'),
  club: require('../../../assets/images/challenges/club.webp'),
  chat: require('../../../assets/images/challenges/chat.webp'),
  manga: require('../../../assets/images/genres/manga.webp'),
};

/** The picture of a challenge; an unknown illustration key draws the stack of books. */
export function ChallengeArt({ art, size = 72 }: { art: string | null; size?: number }) {
  const image = art ? CHALLENGE_IMAGES[art] : undefined;
  if (image) {
    return <Image testID="challenge-art-image" source={image} style={{ width: size, height: size }} contentFit="contain" />;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 72 72">
      {FALLBACK_ART}
    </Svg>
  );
}

/** The golden cup of the Retos header (references/iconos/home/mis_logros). */
export function Trophy({ size = 44 }: { size?: number }) {
  return (
    <Image
      testID="trophy-image"
      source={require('../../../assets/images/challenges/trophy.webp')}
      style={{ width: size, height: size }}
      contentFit="contain"
    />
  );
}

/** The coins of the Narras (references/iconos/retos/narra_*), by tier. */
const NARRA_COINS: Record<NarraTier, ImageSource> = {
  oro: require('../../../assets/images/narras/oro.webp'),
  plata: require('../../../assets/images/narras/plata.webp'),
  bronce: require('../../../assets/images/narras/bronce.webp'),
};

/** The «N» coin of the Narras: a challenge's reward shows its tier; elsewhere it is gold. */
export function NarraCoin({ size = 32, tier = 'oro' }: { size?: number; tier?: NarraTier }) {
  return (
    <Image
      testID={`narra-coin-${tier}`}
      source={NARRA_COINS[tier] ?? NARRA_COINS.oro}
      style={{ width: size, height: size }}
      contentFit="contain"
    />
  );
}

type CrownTone = 'gold' | 'silver' | 'bronze';

/** The crowns of the ranking (references/iconos/retos/corona_*, cut to the crown), by metal. */
const CROWNS: Record<CrownTone, ImageSource> = {
  gold: require('../../../assets/images/crowns/oro.webp'),
  silver: require('../../../assets/images/crowns/plata.webp'),
  bronze: require('../../../assets/images/crowns/bronce.webp'),
};

/** The crown of the ranking; `tone` gives its metal. It is `size` wide and three quarters of that high. */
export function Crown({ size = 28, tone = 'gold' }: { size?: number; tone?: CrownTone }) {
  return (
    <Image
      testID={`crown-${tone}`}
      source={CROWNS[tone]}
      style={{ width: size, height: size * 0.75 }}
      contentFit="contain"
    />
  );
}
