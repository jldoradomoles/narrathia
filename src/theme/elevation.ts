// Corner radii and shadows taken from references/views/new-home.png.
export const Radius = {
  sm: 8, // thumbnails and small tiles
  md: 14, // small cards (bio, level)
  lg: 18, // main cards and panels
  pill: 999,
} as const;

export const Shadows = {
  // Cream cards: a soft, warm brown haze below, paired with a hairline border.
  card: '0px 3px 12px rgba(110, 80, 50, 0.10)',
  // Wine buttons and badges sitting above the page.
  raised: '0px 4px 10px rgba(123, 53, 72, 0.28)',
} as const;
