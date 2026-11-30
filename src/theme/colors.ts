export const Colors = {
  // Brand
  nightBlue: '#0B2D5C',
  burgundy: '#8B0E2E',
  comicRed: '#E63946',
  gold: '#D4A017',
  cream: '#F9E8C9',
  teal: '#16A6C9',
  comicYellow: '#FFC72C',
  // Semantic (light mode default; dark mode will be added with the visual design)
  background: '#F9E8C9',
  surface: '#FFFFFF',
  text: '#0B2D5C',
  textSecondary: '#65727A',
  border: '#D4A017',
} as const;

export type ColorKey = keyof typeof Colors;
