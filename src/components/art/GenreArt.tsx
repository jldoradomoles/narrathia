import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Ellipse, Line, Path, Polygon, Rect } from 'react-native-svg';

export type GenreKey =
  | 'aventuras'
  | 'historica'
  | 'misterio'
  | 'cienciaFiccion'
  | 'realista'
  | 'romantica'
  | 'poesia';

type Art = { colors: readonly [string, string, string]; angle?: 'down' | 'diagonal'; draw: () => ReactNode };

const WIN = '#F0E060';
const WARM = '#F8E050';

const ART: Record<GenreKey, Art> = {
  aventuras: {
    colors: ['#6BA8D4', '#F0C048', '#A06020'],
    draw: () => (
      <>
        <Polygon points="0,106 42,22 84,70 118,8 148,45 174,28 174,106" fill="#5A3818" opacity={0.9} />
        <Polygon points="0,106 42,32 84,80 118,18 148,55 174,38 174,106" fill="#8B5A28" opacity={0.65} />
        <Polygon points="42,22 36,36 48,36" fill="white" opacity={0.85} />
        <Polygon points="118,8 112,22 124,22" fill="white" opacity={0.85} />
        <Circle cx="153" cy="19" r="12" fill="#F8D040" opacity={0.35} />
        <Circle cx="153" cy="19" r="9" fill="#F8D040" />
      </>
    ),
  },
  historica: {
    colors: ['#D4B078', '#E8C880', '#A07838'],
    draw: () => (
      <>
        <Rect x="20" y="30" width="30" height="76" rx="2" fill="#7A5428" opacity={0.7} />
        <Rect x="22" y="20" width="26" height="12" rx="2" fill="#8A6035" opacity={0.6} />
        <Rect x="62" y="40" width="22" height="66" rx="2" fill="#6A4420" opacity={0.75} />
        <Path d="M18,55 Q35,30 52,55" fill="none" stroke="#8A6030" strokeWidth={3} opacity={0.5} />
        <Path d="M62,50 Q73,30 84,50" fill="none" stroke="#8A6030" strokeWidth={3} opacity={0.5} />
        <Rect x="110" y="50" width="40" height="56" rx="1" fill="#A07840" opacity={0.5} />
        <Rect x="118" y="38" width="24" height="68" rx="1" fill="#885820" opacity={0.6} />
      </>
    ),
  },
  misterio: {
    colors: ['#182838', '#243A54', '#1A2F48'],
    draw: () => (
      <>
        <Rect x="0" y="40" width="174" height="66" fill="#141E2C" />
        <Rect x="10" y="30" width="30" height="76" fill="#1E2C3C" />
        <Rect x="14" y="38" width="6" height="6" fill={WIN} opacity={0.9} />
        <Rect x="22" y="38" width="6" height="6" fill={WIN} opacity={0.6} />
        <Rect x="14" y="50" width="6" height="6" fill={WIN} opacity={0.5} />
        <Rect x="50" y="20" width="40" height="86" fill="#222E3E" />
        <Rect x="54" y="30" width="8" height="6" fill={WIN} opacity={0.8} />
        <Rect x="66" y="30" width="8" height="6" fill={WIN} opacity={0.6} />
        <Rect x="54" y="42" width="8" height="6" fill={WIN} opacity={0.7} />
        <Rect x="66" y="42" width="8" height="6" fill={WIN} opacity={0.4} />
        <Rect x="104" y="10" width="28" height="96" fill="#1E2A3A" />
        <Rect x="108" y="20" width="8" height="6" fill={WIN} opacity={0.9} />
        <Rect x="118" y="20" width="8" height="6" fill={WIN} opacity={0.7} />
        <Line x1="140" y1="0" x2="145" y2="60" stroke="#C0A020" strokeWidth={1.5} />
        <Circle cx="145" cy="60" r="4" fill="#C0A020" opacity={0.9} />
        <Ellipse cx="87" cy="106" rx="80" ry="20" fill="#243A54" opacity={0.6} />
      </>
    ),
  },
  cienciaFiccion: {
    colors: ['#06082A', '#121050', '#1A0A40'],
    draw: () => (
      <>
        {[
          [20, 15, 1.2, 0.9],
          [45, 8, 0.9, 0.8],
          [70, 20, 1.5, 0.7],
          [95, 10, 1, 0.9],
          [118, 6, 1.3, 0.8],
          [140, 18, 0.8, 0.7],
          [160, 10, 1.2, 0.9],
          [30, 35, 0.8, 0.6],
          [155, 40, 1, 0.7],
          [10, 50, 0.7, 0.8],
        ].map(([cx, cy, r, o]) => (
          <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="white" opacity={o} />
        ))}
        <Circle cx="87" cy="60" r="22" fill="none" stroke="#8060C0" strokeWidth={1.5} opacity={0.9} />
        <Ellipse cx="87" cy="60" rx="34" ry="10" fill="none" stroke="#A080E0" strokeWidth={2} opacity={0.7} />
        <Circle cx="87" cy="60" r="16" fill="#6040A0" opacity={0.8} />
        <Circle cx="87" cy="60" r="12" fill="#8060C0" opacity={0.7} />
        <Circle cx="92" cy="56" r="4" fill="#A090D0" opacity={0.5} />
      </>
    ),
  },
  realista: {
    colors: ['#E09040', '#F0B858', '#C07838'],
    draw: () => (
      <>
        <Rect x="0" y="45" width="174" height="61" fill="#B87030" opacity={0.4} />
        <Rect x="8" y="20" width="22" height="86" fill="#A06028" opacity={0.8} />
        <Rect x="8" y="30" width="5" height="6" fill={WARM} opacity={0.9} />
        <Rect x="8" y="42" width="5" height="6" fill={WARM} opacity={0.7} />
        <Rect x="17" y="30" width="5" height="6" fill={WARM} opacity={0.8} />
        <Rect x="38" y="30" width="30" height="76" fill="#C07840" opacity={0.75} />
        <Rect x="40" y="34" width="6" height="5" fill={WARM} opacity={0.9} />
        <Rect x="50" y="34" width="6" height="5" fill={WARM} opacity={0.7} />
        <Rect x="40" y="44" width="6" height="5" fill={WARM} opacity={0.6} />
        <Rect x="78" y="10" width="26" height="96" fill="#A86030" opacity={0.7} />
        <Rect x="78" y="18" width="8" height="6" fill={WARM} opacity={0.8} />
        <Rect x="90" y="18" width="8" height="6" fill={WARM} opacity={0.6} />
        <Rect x="78" y="28" width="8" height="6" fill={WARM} opacity={0.7} />
        <Rect x="118" y="38" width="20" height="68" fill="#C87838" opacity={0.6} />
        <Rect x="148" y="28" width="26" height="78" fill="#B07030" opacity={0.7} />
      </>
    ),
  },
  romantica: {
    colors: ['#F4C8DC', '#F0A8C8', '#E890B4'],
    draw: () => (
      <>
        <Path d="M30,80 Q40,20 70,10 Q80,8 90,15 Q110,25 100,60" stroke="#C06090" strokeWidth={3} fill="none" opacity={0.6} />
        <Path d="M90,15 Q120,5 140,25 Q160,45 150,80" stroke="#C06090" strokeWidth={2.5} fill="none" opacity={0.5} />
        {[
          [52, 32, 6, '#F8D0E4', 0.9],
          [68, 20, 5, '#F8C8DC', 0.85],
          [80, 28, 7, '#F8D0E4', 0.9],
          [98, 18, 5, '#F8C8DC', 0.8],
          [112, 30, 6, '#F8D0E4', 0.85],
          [128, 22, 5, '#F8C8DC', 0.9],
          [144, 35, 7, '#F8D0E4', 0.8],
          [40, 55, 5, '#F8D0E4', 0.7],
          [60, 48, 6, '#F8C8DC', 0.75],
          [155, 55, 5, '#F8D0E4', 0.7],
        ].map(([cx, cy, r, fill, o]) => (
          <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={fill as string} opacity={o as number} />
        ))}
      </>
    ),
  },
  poesia: {
    colors: ['#F8EDD5', '#EED8B0', '#F4E6C8'],
    angle: 'diagonal',
    draw: () => (
      <>
        <Path d="M180,8 C170,20 160,30 170,50 C175,60 185,65 190,55 C200,38 195,15 180,8 Z" fill="#C89020" opacity={0.4} />
        <Path d="M182,10 C175,25 165,38 175,55" stroke="#A87010" strokeWidth={2.5} strokeLinecap="round" fill="none" opacity={0.5} />
        <Path d="M179,12 C169,22 162,36 172,52" stroke="#C89020" strokeWidth={1.5} fill="none" opacity={0.4} />
        <Line x1="40" y1="22" x2="140" y2="22" stroke="#C09828" strokeWidth={1} opacity={0.25} />
        <Line x1="40" y1="30" x2="130" y2="30" stroke="#C09828" strokeWidth={1} opacity={0.2} />
        <Line x1="40" y1="38" x2="135" y2="38" stroke="#C09828" strokeWidth={1} opacity={0.2} />
        <Line x1="40" y1="46" x2="120" y2="46" stroke="#C09828" strokeWidth={1} opacity={0.15} />
      </>
    ),
  },
};

export function GenreArt({ genre, height }: { genre: GenreKey; height: number }) {
  const art = ART[genre];
  const diagonal = art.angle === 'diagonal';
  return (
    <View style={[styles.box, { height }]}>
      <LinearGradient
        colors={art.colors}
        start={{ x: 0, y: 0 }}
        end={diagonal ? { x: 1, y: 1 } : { x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox={diagonal ? '0 0 260 70' : '0 0 174 106'}
        preserveAspectRatio={diagonal ? 'xMinYMid slice' : 'xMidYMax slice'}
      >
        {art.draw()}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden' },
});
