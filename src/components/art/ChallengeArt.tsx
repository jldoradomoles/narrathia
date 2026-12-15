import type { ReactElement } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { Colors, Fonts } from '@/theme';

// Illustrations of the Retos tab, after references/views/retos.png. Each one is drawn on a 72 × 72 box.

const WINE = Colors.primary;
const GOLD = Colors.gold;
const GOLD_DARK = '#A8823F';
const NAVY = '#3E4E78';
const INK = '#3A2A33';
const PAPER = '#F6ECDC';
const LEAF = '#8C9A5B';

const ART: Record<string, () => ReactElement> = {
  books: () => (
    <G>
      <Rect x={8} y={46} width={52} height={14} rx={2} fill={WINE} />
      <Rect x={8} y={51} width={52} height={3} fill={GOLD} />
      <Rect x={12} y={32} width={48} height={14} rx={2} fill={NAVY} />
      <Rect x={12} y={37} width={48} height={3} fill={GOLD} />
      <Rect x={6} y={18} width={50} height={14} rx={2} fill={WINE} />
      <Rect x={6} y={23} width={50} height={3} fill={GOLD} />
      <Path d="M56 18h4v14h-4zM60 32h3v14h-3zM60 46h4v14h-4z" fill={PAPER} />
    </G>
  ),
  globe: () => (
    <G>
      <Path d="M20 60h32M36 54v6" stroke={GOLD_DARK} strokeWidth={3} strokeLinecap="round" />
      <Path d="M14 30a22 22 0 0 0 38 16" stroke={GOLD_DARK} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <Circle cx={34} cy={30} r={19} fill="#5B8EC2" />
      <Path
        d="M24 18c5-3 9 0 8 4s-6 3-5 8 6 5 4 10-7 3-9-1-3-9 0-13zM40 14c5 1 10 5 11 10-3 1-6-1-8 2s1 7-2 9-6-2-5-6 1-6 0-9 1-6 4-6z"
        fill="#7FA66A"
      />
      <Ellipse cx={34} cy={30} rx={19} ry={19} stroke="#3F6E9E" strokeWidth={1.5} fill="none" />
    </G>
  ),
  clapper: () => (
    <G>
      <Rect x={10} y={30} width={52} height={30} rx={3} fill={INK} />
      <Path d="M18 40h36M18 47h36M18 54h24" stroke={PAPER} strokeWidth={2} strokeLinecap="round" opacity={0.7} />
      <G transform="rotate(-14 10 30)">
        <Rect x={10} y={18} width={52} height={11} rx={2} fill={INK} />
        <Path d="M16 18l-6 11h7l6-11zM30 18l-6 11h7l6-11zM44 18l-6 11h7l6-11zM58 18l-6 11h7l3-6v-5z" fill={PAPER} />
      </G>
    </G>
  ),
  laurel: () => (
    <G>
      <Path d="M22 58c-10-8-12-24-4-36M50 58c10-8 12-24 4-36" stroke={LEAF} strokeWidth={2} fill="none" strokeLinecap="round" />
      {[0, 1, 2, 3].map((i) => (
        <G key={i}>
          <Ellipse cx={15 - i * 0.6} cy={50 - i * 8} rx={3} ry={6} fill={LEAF} transform={`rotate(${-35 + i * 10} ${15 - i * 0.6} ${50 - i * 8})`} />
          <Ellipse cx={57 + i * 0.6} cy={50 - i * 8} rx={3} ry={6} fill={LEAF} transform={`rotate(${35 - i * 10} ${57 + i * 0.6} ${50 - i * 8})`} />
        </G>
      ))}
      <Circle cx={36} cy={28} r={9} fill={PAPER} stroke={GOLD_DARK} strokeWidth={1.5} />
      <Path d="M24 56c0-10 5-16 12-16s12 6 12 16z" fill={PAPER} stroke={GOLD_DARK} strokeWidth={1.5} />
      <Path d="M28 24c3-6 13-6 16 0" stroke={LEAF} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    </G>
  ),
  stack: () => (
    <G>
      {[WINE, NAVY, GOLD_DARK, WINE, NAVY].map((color, i) => (
        <Rect key={i} x={14 + (i % 2) * 4} y={52 - i * 9} width={42} height={8} rx={2} fill={color} />
      ))}
      <Path d="M30 8l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill={GOLD} />
    </G>
  ),
  pages: () => (
    <G>
      <Path d="M8 22c10-4 20-4 28 2v34c-8-6-18-6-28-2z" fill={PAPER} stroke={GOLD_DARK} strokeWidth={1.5} />
      <Path d="M64 22c-10-4-20-4-28 2v34c8-6 18-6 28-2z" fill={PAPER} stroke={GOLD_DARK} strokeWidth={1.5} />
      <Path d="M14 30h16M14 36h16M14 42h12M42 30h16M42 36h16M42 42h12" stroke={Colors.textFaint} strokeWidth={1.5} strokeLinecap="round" />
      <Path d="M36 24v34" stroke={WINE} strokeWidth={2} />
    </G>
  ),
  compass: () => (
    <G>
      <Circle cx={36} cy={36} r={24} fill={PAPER} stroke={GOLD_DARK} strokeWidth={3} />
      <Circle cx={36} cy={36} r={18} fill="none" stroke={GOLD} strokeWidth={1} />
      <Path d="M36 16l5 20h-10z" fill={WINE} />
      <Path d="M36 56l-5-20h10z" fill={NAVY} />
      <Circle cx={36} cy={36} r={3} fill={GOLD_DARK} />
    </G>
  ),
  quill: () => (
    <G>
      <Path d="M20 50h24l-3 10H23z" fill={INK} />
      <Rect x={18} y={46} width={28} height={5} rx={2} fill={GOLD_DARK} />
      <Path d="M30 46C34 30 44 16 60 8c-2 14-12 28-26 34z" fill={PAPER} stroke={GOLD_DARK} strokeWidth={1.5} />
      <Path d="M30 46C38 34 46 22 56 12" stroke={GOLD_DARK} strokeWidth={1.5} fill="none" />
    </G>
  ),
  club: () => (
    <G>
      <Circle cx={20} cy={28} r={7} fill={GOLD} />
      <Path d="M8 52c0-9 5-14 12-14s12 5 12 14z" fill={GOLD} />
      <Circle cx={52} cy={28} r={7} fill={NAVY} />
      <Path d="M40 52c0-9 5-14 12-14s12 5 12 14z" fill={NAVY} />
      <Circle cx={36} cy={24} r={9} fill={WINE} />
      <Path d="M20 56c0-11 7-17 16-17s16 6 16 17z" fill={WINE} />
    </G>
  ),
  chat: () => (
    <G>
      <Path d="M8 14h36a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H22l-8 8v-8h-6a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z" fill={WINE} />
      <Path d="M28 34h32a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4h-4v8l-8-8H28a4 4 0 0 1-4-4V38a4 4 0 0 1 4-4z" fill={GOLD} />
      <Path d="M14 24h26M14 30h18" stroke={PAPER} strokeWidth={2} strokeLinecap="round" />
    </G>
  ),
};

/** The illustration of a challenge; an unknown key draws the stack of books. */
export function ChallengeArt({ art, size = 72 }: { art: string | null; size?: number }) {
  const draw = (art && ART[art]) || ART.books;
  return (
    <Svg width={size} height={size} viewBox="0 0 72 72">
      {draw()}
    </Svg>
  );
}

/** The gold «N» coin of the Narras. */
export function NarraCoin({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Defs>
        <LinearGradient id="narra" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F3D27A" />
          <Stop offset="1" stopColor="#C8952F" />
        </LinearGradient>
      </Defs>
      <Circle cx={20} cy={20} r={19} fill="url(#narra)" stroke={GOLD_DARK} strokeWidth={1.5} />
      <Circle cx={20} cy={20} r={14.5} fill="none" stroke="#FBE7B0" strokeWidth={1.2} />
      <SvgText x={20} y={26.5} textAnchor="middle" fontSize={18} fontFamily={Fonts.serifBold} fill="#8A5E14">
        N
      </SvgText>
    </Svg>
  );
}

/** The crown over the podium; `tone` gives its metal. */
export function Crown({ size = 28, tone = 'gold' }: { size?: number; tone?: 'gold' | 'silver' | 'bronze' }) {
  const fill = tone === 'silver' ? '#BFC3CC' : tone === 'bronze' ? '#D49A5E' : '#E8B83E';
  return (
    <Svg width={size} height={size * 0.75} viewBox="0 0 40 30">
      <Path d="M4 26l-2-18 10 8 8-14 8 14 10-8-2 18z" fill={fill} stroke={GOLD_DARK} strokeWidth={1.2} strokeLinejoin="round" />
      <Circle cx={2} cy={8} r={2} fill={fill} />
      <Circle cx={20} cy={2.5} r={2.2} fill={fill} />
      <Circle cx={38} cy={8} r={2} fill={fill} />
      <Circle cx={20} cy={18} r={2.4} fill={WINE} />
    </Svg>
  );
}
