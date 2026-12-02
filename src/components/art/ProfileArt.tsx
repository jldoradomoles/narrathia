import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';

const GOLD = '#C89010';
const GOLD_LIGHT = '#D4A824';

function LaurelLeaves() {
  return (
    <G opacity={0.85}>
      <Ellipse cx="12" cy="40" rx="6" ry="10" fill={GOLD} transform="rotate(-50 12 40)" />
      <Ellipse cx="8" cy="56" rx="6" ry="10" fill={GOLD_LIGHT} transform="rotate(-20 8 56)" />
      <Ellipse cx="10" cy="72" rx="5" ry="9" fill={GOLD} transform="rotate(10 10 72)" />
      <Ellipse cx="18" cy="85" rx="5" ry="8" fill={GOLD_LIGHT} transform="rotate(35 18 85)" />
      <Path d="M20 30 Q10 56 20 88" stroke="#A07808" strokeWidth={1.2} fill="none" />
    </G>
  );
}

export function Wreath({ size = 112 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 112 112">
      <Circle cx="56" cy="56" r="53" fill="none" stroke={GOLD} strokeWidth={2.5} />
      <LaurelLeaves />
      <G transform="translate(112,0) scale(-1,1)">
        <LaurelLeaves />
      </G>
      <Path d="M38 104 Q56 112 74 104" stroke={GOLD} strokeWidth={2} fill="none" strokeLinecap="round" />
      <Circle cx="56" cy="109" r="3" fill={GOLD} />
    </Svg>
  );
}

export function AvatarPortrait({ size = 100 }: { size?: number }) {
  const skin = '#F0C8A0';
  const hair = '#7A3B10';
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx="50" cy="50" r="50" fill="#E0C8F0" />
      <Ellipse cx="50" cy="80" rx="50" ry="30" fill="#D0B4E8" opacity={0.5} />
      <Path d="M20 100 Q20 72 50 70 Q80 72 80 100 Z" fill="#E8D5F0" />
      <Path d="M38 72 Q50 76 62 72" stroke="#D0B0E0" strokeWidth={2} fill="none" strokeLinecap="round" />
      <Rect x="43" y="60" width="14" height="14" rx="5" fill={skin} />
      <Ellipse cx="50" cy="45" rx="20" ry="21" fill={skin} />
      <Ellipse cx="50" cy="32" rx="22" ry="18" fill={hair} />
      <Ellipse cx="30" cy="46" rx="10" ry="16" fill={hair} />
      <Ellipse cx="70" cy="46" rx="10" ry="16" fill={hair} />
      <Circle cx="54" cy="26" r="10" fill="#8B4513" />
      <Circle cx="46" cy="27" r="7" fill="#8B4513" />
      <Path d="M44 24 Q50 20 56 23" stroke="#A05020" strokeWidth={2} fill="none" opacity={0.5} />
      <Ellipse cx="30" cy="48" rx="4" ry="5" fill={skin} />
      <Ellipse cx="70" cy="48" rx="4" ry="5" fill={skin} />
      <Ellipse cx="42" cy="45" rx="4" ry="4.5" fill="white" />
      <Ellipse cx="58" cy="45" rx="4" ry="4.5" fill="white" />
      <Ellipse cx="42" cy="45" rx="2.8" ry="3.2" fill="#3D1A0A" />
      <Ellipse cx="58" cy="45" rx="2.8" ry="3.2" fill="#3D1A0A" />
      <Circle cx="43.2" cy="43.5" r="1" fill="white" opacity={0.7} />
      <Circle cx="59.2" cy="43.5" r="1" fill="white" opacity={0.7} />
      <Path d="M38 40 Q42 37.5 46 39.5" stroke="#4A2010" strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <Path d="M54 39.5 Q58 37.5 62 40" stroke="#4A2010" strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <Path d="M48 51 Q50 54 52 51" stroke="#D4906A" strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <Path d="M43 57 Q50 63 57 57" stroke="#C07868" strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <Ellipse cx="35" cy="54" rx="6" ry="4" fill="#F09898" opacity={0.3} />
      <Ellipse cx="65" cy="54" rx="6" ry="4" fill="#F09898" opacity={0.3} />
      <Circle cx="30" cy="52" r="2" fill={GOLD} />
    </Svg>
  );
}

export function LaurelSprig({ flipped }: { flipped?: boolean }) {
  return (
    <Svg width={18} height={36} viewBox="0 0 20 40" style={flipped ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Path d="M10 38 Q4 30 4 20 Q4 10 10 4" stroke={GOLD} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <Ellipse cx="4.5" cy="10" rx="5" ry="8" fill={GOLD} opacity={0.65} transform="rotate(-30 4.5 10)" />
      <Ellipse cx="3.5" cy="21" rx="5" ry="8" fill={GOLD_LIGHT} opacity={0.6} transform="rotate(-10 3.5 21)" />
      <Ellipse cx="5.5" cy="31" rx="4.5" ry="7" fill={GOLD} opacity={0.55} transform="rotate(15 5.5 31)" />
    </Svg>
  );
}

export function LevelBars() {
  return (
    <Svg width={26} height={24} viewBox="0 0 32 28">
      <Rect x="1" y="12" width="7" height="15" rx="1" fill="#891838" opacity={0.6} />
      <Rect x="9" y="7" width="7" height="20" rx="1" fill="#891838" />
      <Rect x="17" y="10" width="7" height="17" rx="1" fill="#C04070" opacity={0.75} />
    </Svg>
  );
}

export function LevelStar({ on }: { on: boolean }) {
  return (
    <Svg width={11} height={11} viewBox="0 0 14 14">
      <Path d="M7 1l1.4 4.2H13l-3.5 2.6 1.3 4.2L7 9.4l-3.8 2.6 1.3-4.2L1 5.2h4.6z" fill={on ? GOLD : '#E0D8C8'} />
    </Svg>
  );
}

export function QuoteMark() {
  return (
    <Svg width={12} height={11} viewBox="0 0 16 14" style={{ opacity: 0.5 }}>
      <Path
        d="M5 0Q2 0 1 2 0 4 0 7Q0 11 5 11L4 14Q9 12 9 7 9 4 8 2 7 0 5 0ZM13 0Q10 0 9 2 8 4 8 7Q8 11 13 11L12 14Q17 12 17 7 17 4 16 2 15 0 13 0Z"
        fill="#891838"
      />
    </Svg>
  );
}

export function FeatherHeart() {
  return (
    <>
      <Svg width={10} height={16} viewBox="0 0 12 20">
        <Path d="M6 1 Q10 5 9 11 Q8 17 6 19 Q4 17 3 11 Q2 5 6 1Z" fill="#C0A8D0" opacity={0.6} />
        <Path d="M6 1 L6 19" stroke="#8B70A0" strokeWidth={0.6} />
      </Svg>
      <Svg width={11} height={10} viewBox="0 0 14 12">
        <Path
          d="M7 11 C7 11 1 7 1 4 C1 2 2.5 1 4 1 C5.2 1 6.3 1.6 7 2.3 C7.7 1.6 8.8 1 10 1 C11.5 1 13 2 13 4 C13 7 7 11 7 11Z"
          fill="#E87898"
          opacity={0.7}
        />
      </Svg>
    </>
  );
}

export function OpenBookStat() {
  return (
    <Svg width={28} height={24} viewBox="0 0 32 28">
      <Path d="M16 4 Q8 2 2 6 L2 26 Q8 22 16 24 Q24 22 30 26 L30 6 Q24 2 16 4Z" fill="#FAE8F0" stroke="#891838" strokeWidth={1.5} />
      <Line x1="16" y1="4" x2="16" y2="24" stroke="#891838" strokeWidth={1} opacity={0.6} />
    </Svg>
  );
}

export function BookmarkStat() {
  return (
    <Svg width={20} height={28} viewBox="0 0 22 32">
      <Path d="M3 2h16a2 2 0 012 2v24l-10-5-10 5V4a2 2 0 012-2z" fill="#FAE8F0" stroke="#891838" strokeWidth={1.5} />
    </Svg>
  );
}

export const TASTES = [
  { label: 'Histórica', bg: '#FFF8F0', icon: 'helmet' },
  { label: 'Fantasía', bg: '#F5F0FF', icon: 'castle' },
  { label: 'Misterio', bg: '#F4F4F8', icon: 'magnifier' },
  { label: 'Romántica', bg: '#FFF0F5', icon: 'heart' },
  { label: 'Ciencia ficción', bg: '#F0F5FF', icon: 'rocket' },
  { label: 'Viajes', bg: '#F0FFF5', icon: 'globe' },
  { label: 'Naturaleza', bg: '#F0FFF0', icon: 'leaf' },
  { label: 'Clásicos', bg: '#FFFBF0', icon: 'scroll' },
] as const;

export function TasteIcon({ icon }: { icon: (typeof TASTES)[number]['icon'] }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 28 28">
      {TASTE_SHAPES[icon]}
    </Svg>
  );
}

const TASTE_SHAPES = {
  helmet: (
    <>
      <Ellipse cx="14" cy="13" rx="8" ry="7" fill="#D4A020" />
      <Rect x="10" y="18" width="8" height="5" rx="1" fill="#B88010" />
      <Path d="M6 13 Q6 7 14 6 Q22 7 22 13" fill="#E8B828" />
      <Path d="M12 7 Q14 2 16 7" fill="#C83030" />
      <Rect x="12" y="15" width="4" height="2" rx="0.5" fill="#806000" />
      <Rect x="6" y="11" width="2" height="3" rx="0.5" fill="#D4A020" />
      <Rect x="20" y="11" width="2" height="3" rx="0.5" fill="#D4A020" />
    </>
  ),
  castle: (
    <>
      <Rect x="9" y="14" width="10" height="12" rx="1" fill="#9B7EC8" />
      <Rect x="6" y="10" width="4" height="8" rx="0.5" fill="#B08FD8" />
      <Rect x="18" y="10" width="4" height="8" rx="0.5" fill="#B08FD8" />
      <Polygon points="14,3 18,13 10,13" fill="#C0A0E8" />
      <Rect x="12" y="19" width="4" height="6" rx="0.5" fill="#F5F0FF" />
      <Rect x="6" y="8.5" width="1.5" height="2.5" fill="#D0B8F0" />
      <Rect x="8.5" y="8.5" width="1.5" height="2.5" fill="#D0B8F0" />
      <Rect x="18" y="8.5" width="1.5" height="2.5" fill="#D0B8F0" />
      <Rect x="20.5" y="8.5" width="1.5" height="2.5" fill="#D0B8F0" />
    </>
  ),
  magnifier: (
    <>
      <Circle cx="11" cy="11" r="7" fill="none" stroke="#4A4A5A" strokeWidth={2} />
      <Circle cx="11" cy="11" r="4" fill="#D0C8E0" opacity={0.5} />
      <Line x1="16.5" y1="16.5" x2="22" y2="22" stroke="#4A4A5A" strokeWidth={2.5} strokeLinecap="round" />
      <Ellipse cx="6" cy="4" rx="4" ry="1.5" fill="#6A6A7A" opacity={0.4} />
    </>
  ),
  heart: (
    <Path
      d="M14 24 C14 24 4 16 4 10 C4 7 6.5 5 9 5 C11 5 13 6 14 7.5 C15 6 17 5 19 5 C21.5 5 24 7 24 10 C24 16 14 24 14 24Z"
      fill="#E87898"
    />
  ),
  rocket: (
    <>
      <Path d="M14 4 Q18 8 18 16 L14 25 L10 16 Q10 8 14 4Z" fill="#5080D0" />
      <Ellipse cx="14" cy="8" rx="2.5" ry="3" fill="#A0C0F0" />
      <Path d="M10 16 Q7 18 8 23 L14 25" fill="#E87040" opacity={0.9} />
      <Path d="M18 16 Q21 18 20 23 L14 25" fill="#E87040" opacity={0.9} />
      <Rect x="13" y="1" width="2" height="4" rx="1" fill="#C0D8FF" />
    </>
  ),
  globe: (
    <>
      <Circle cx="14" cy="14" r="10" fill="none" stroke="#4090D0" strokeWidth={1.5} />
      <Circle cx="14" cy="14" r="10" fill="#4090D0" opacity={0.1} />
      <Ellipse cx="14" cy="14" rx="4" ry="10" fill="none" stroke="#4090D0" strokeWidth={0.8} />
      <Line x1="4" y1="14" x2="24" y2="14" stroke="#4090D0" strokeWidth={0.8} />
      <Path d="M5.5 9.5 Q14 11.5 22.5 9.5" stroke="#4090D0" strokeWidth={0.7} fill="none" />
      <Path d="M5.5 18.5 Q14 16.5 22.5 18.5" stroke="#4090D0" strokeWidth={0.7} fill="none" />
    </>
  ),
  leaf: (
    <>
      <Line x1="14" y1="25" x2="14" y2="10" stroke="#2D7A2D" strokeWidth={1.5} strokeLinecap="round" />
      <Path d="M14 11 Q9 7 5 9 Q9 14 14 11Z" fill="#4CAF50" />
      <Path d="M14 16 Q19 11 23 13 Q19 19 14 16Z" fill="#66BB6A" />
      <Path d="M14 21 Q9 16 6 18 Q9 23 14 21Z" fill="#4CAF50" />
    </>
  ),
  scroll: (
    <>
      <Rect x="6" y="6" width="16" height="18" rx="2" fill="#F5E8C0" />
      <Rect x="6" y="5.5" width="16" height="2" rx="1" fill="#C8A020" />
      <Rect x="6" y="22.5" width="16" height="2" rx="1" fill="#C8A020" />
      <Circle cx="6" cy="6.5" r="2" fill="#C8A020" />
      <Circle cx="22" cy="6.5" r="2" fill="#C8A020" />
      <Circle cx="6" cy="23.5" r="2" fill="#C8A020" />
      <Circle cx="22" cy="23.5" r="2" fill="#C8A020" />
      <Line x1="10" y1="12" x2="18" y2="12" stroke="#8B7040" strokeWidth={1} />
      <Line x1="10" y1="15" x2="18" y2="15" stroke="#8B7040" strokeWidth={1} />
      <Line x1="10" y1="18" x2="16" y2="18" stroke="#8B7040" strokeWidth={1} />
    </>
  ),
};

export function FavouriteCover({ art }: { art: 'pride' | 'prince' | 'macondo' }) {
  return (
    <Svg width={41} height={62} viewBox="0 0 41 62">
      {COVER_SHAPES[art]}
    </Svg>
  );
}

export const FAVOURITE_EDGE = { pride: '#C04070', prince: '#3060A0', macondo: '#906020' } as const;

const COVER_SHAPES = {
  pride: (
    <>
      <Rect width="41" height="62" fill="#F5D0D8" />
      <Rect width="41" height="30" fill="#FFE8F0" />
      <Rect y="40" width="41" height="22" fill="#F0D8E8" />
      <Ellipse cx="20" cy="22" rx="6" ry="7" fill="#8B2050" />
      <Path d="M14 30 Q20 35 26 30 L28 56 H12 Z" fill="#8B2050" />
      <Circle cx="20" cy="17" r="5" fill="#5A1830" />
      <Circle cx="8" cy="42" r="3.5" fill="#E06080" opacity={0.7} />
      <Circle cx="11" cy="38" r="2.5" fill="#E87898" opacity={0.6} />
      <Circle cx="33" cy="40" r="3" fill="#C84060" opacity={0.6} />
      <Circle cx="30" cy="36" r="2" fill="#E87898" opacity={0.5} />
      <Rect x="5" y="4" width="31" height="10" rx="2" fill="white" opacity={0.6} />
    </>
  ),
  prince: (
    <>
      <Rect width="41" height="62" fill="#1840A0" />
      <Circle cx="8" cy="8" r="1.2" fill="white" opacity={0.9} />
      <Circle cx="30" cy="6" r="1.5" fill="white" />
      <Circle cx="16" cy="13" r="0.8" fill="white" opacity={0.7} />
      <Circle cx="36" cy="16" r="1" fill="white" opacity={0.8} />
      <Circle cx="5" cy="20" r="0.7" fill="white" opacity={0.6} />
      <Circle cx="38" cy="28" r="0.8" fill="white" opacity={0.7} />
      <Ellipse cx="22" cy="45" rx="12" ry="10" fill="#C0A040" />
      <Ellipse cx="22" cy="45" rx="16" ry="4" fill="none" stroke="#E0C060" strokeWidth={2.5} />
      <Ellipse cx="22" cy="34" rx="3.5" ry="4" fill="#F5CFA0" />
      <Rect x="20" y="37" width="4" height="6" rx="1" fill="#98B840" />
      <Ellipse cx="22" cy="31.5" rx="4.5" ry="2" fill="#D04070" />
      <Rect x="20" y="29" width="4" height="3" rx="0.5" fill="#D04070" />
    </>
  ),
  macondo: (
    <>
      <Rect width="41" height="62" fill="#E8C060" />
      <Rect width="41" height="30" fill="#F0D080" />
      <Rect x="18" y="30" width="5" height="28" fill="#6B4010" />
      <Circle cx="20" cy="22" r="12" fill="#8B6020" opacity={0.9} />
      <Circle cx="12" cy="22" r="8" fill="#A07828" opacity={0.8} />
      <Circle cx="28" cy="22" r="8" fill="#907020" opacity={0.8} />
      <Circle cx="20" cy="14" r="7" fill="#C0960C" opacity={0.7} />
      <Ellipse cx="8" cy="14" rx="4" ry="2.5" fill="#D08020" opacity={0.75} transform="rotate(-25 8 14)" />
      <Ellipse cx="8" cy="14" rx="4" ry="2.5" fill="#E09030" opacity={0.65} transform="rotate(25 8 14)" />
      <Ellipse cx="34" cy="10" rx="3" ry="2" fill="#C07020" opacity={0.7} transform="rotate(-20 34 10)" />
      <Ellipse cx="34" cy="10" rx="3" ry="2" fill="#D08830" opacity={0.6} transform="rotate(20 34 10)" />
    </>
  ),
};
