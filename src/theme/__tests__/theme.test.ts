import { Colors, Fonts, Radius, Shadows, Spacing } from '../index';

describe('Theme', () => {
  it('uses the design palette', () => {
    expect(Colors.primary).toBe('#7B3548');
    expect(Colors.text).toBe('#2A1218');
    expect(Colors.background).toBe('#FDF4E6');
    expect(Colors.card).toBe('#FDFAF6');
    expect(Colors.chip).toBe('#F4EBE0');
    expect(Colors.gold).toBe('#C6A66B');
  });

  it('paints the background with a single ivory, without gradient or waves', () => {
    expect(Colors).not.toHaveProperty('heroGradient');
    expect(Colors).not.toHaveProperty('waves');
  });

  it('uses Playfair Display for titles and Inter for text', () => {
    expect(Fonts.serifSemiBold).toBe('PlayfairDisplay_600SemiBold');
    expect(Fonts.serifBold).toBe('PlayfairDisplay_700Bold');
    expect(Fonts.sans).toBe('Inter_400Regular');
    expect(Fonts.sansSemiBold).toBe('Inter_600SemiBold');
  });

  it('defines corner radii from small to large', () => {
    expect(Radius.sm).toBeLessThan(Radius.md);
    expect(Radius.md).toBeLessThan(Radius.lg);
  });

  it('defines card and raised shadows as boxShadow strings', () => {
    expect(Shadows.card).toMatch(/^0px \d+px \d+px rgba\(/);
    expect(Shadows.raised).toMatch(/^0px \d+px \d+px rgba\(/);
  });

  it('Spacing values are multiples of 4', () => {
    Object.values(Spacing).forEach((v) => {
      expect(v % 4).toBe(0);
    });
  });
});
