import { Colors, Fonts, Spacing } from '../index';

describe('Theme', () => {
  it('uses the design palette', () => {
    expect(Colors.primary).toBe('#891838');
    expect(Colors.text).toBe('#2A0F1E');
    expect(Colors.background).toBe('#FAF2F6');
    expect(Colors.card).toBe('#FDFAF8');
    expect(Colors.chip).toBe('#FAE8F0');
    expect(Colors.gold).toBe('#C89010');
    expect(Colors.heroGradient).toEqual(['#F8DEED', '#F2CCDD', '#EAC0D4']);
  });

  it('uses Playfair Display for titles and Inter for text', () => {
    expect(Fonts.serifSemiBold).toBe('PlayfairDisplay_600SemiBold');
    expect(Fonts.serifBold).toBe('PlayfairDisplay_700Bold');
    expect(Fonts.sans).toBe('Inter_400Regular');
    expect(Fonts.sansSemiBold).toBe('Inter_600SemiBold');
  });

  it('Spacing values are multiples of 4', () => {
    Object.values(Spacing).forEach((v) => {
      expect(v % 4).toBe(0);
    });
  });
});
