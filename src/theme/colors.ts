export const Colors = {
  primary: '#891838',
  primaryLight: '#B02050',
  text: '#2A0F1E',
  textBody: '#4A2838',
  textSoft: '#5A3040',
  textMuted: '#8B6070',
  textSecondary: '#6B4050',
  textFaint: '#9B7080',
  placeholder: '#A87888',
  background: '#FAF2F6',
  card: '#FDFAF8',
  white: '#FFFFFF',
  chip: '#FAE8F0',
  chipBorder: '#E8C8D8',
  chipBorderStrong: '#F4C8D8',
  divider: '#E8D0D8',
  track: '#F0D8E4',
  gold: '#C89010',
  goldLight: '#D4A824',
  starEmpty: '#E0D8C8',
  heroGradient: ['#F8DEED', '#F2CCDD', '#EAC0D4'],
  waves: ['#E2B2CC', '#D29EBC', '#C08AAA'],
} as const;

export type ColorKey = keyof typeof Colors;

export const shadow = (opacity: number, y = 2, blur = 10) =>
  `0px ${y}px ${blur}px rgba(139, 24, 56, ${opacity})`;
