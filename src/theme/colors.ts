export const Colors = {
  primary: '#7B3548',
  primaryDark: '#5A2333', // primary, for the selected Clubs button in Comunidad
  primaryLight: '#9B4560',
  primaryTint: '#F8ECEF', // tile of the read books in Perfil and Mi diario lector
  blue: '#3F6390', // outline of the profile and bell buttons in Inicio, and the Foro button in Comunidad
  blueDark: '#2A4569', // blue, for the selected Foro button
  blueTint: '#EEEFF7', // tile of the pending books in Perfil and of the pages in Mi diario lector
  text: '#2A1218',
  textBody: '#4A2830',
  textSoft: '#5A3038',
  textMuted: '#7A6060',
  textSecondary: '#6B4048',
  textFaint: '#9A8070',
  placeholder: '#A88070',
  background: '#FDF4E6', // ivory, the only page colour across the app
  card: '#FDFAF6',
  cardBorder: '#EFE4D6',
  white: '#FFFFFF',
  chip: '#F4EBE0',
  chipBorder: '#E0D0C0',
  chipBorderStrong: '#E8C8A8',
  divider: '#E0D4C4',
  track: '#E8DFD0',
  gold: '#C6A66B',
  goldLight: '#D4B87A',
  goldDark: '#86611F', // gold, for text on goldTint
  goldTint: '#F4EEDC', // tile of the reading days in Mi diario lector
  sage: '#A3A58A',
  rosePowder: '#C58D91',
  starEmpty: '#E0D8C8',
  overlay: 'rgba(42, 18, 24, 0.45)', // behind a modal message (text colour, translucent)
} as const;

export type ColorKey = keyof typeof Colors;
