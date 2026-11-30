import { Colors, Typography, Spacing } from '../index';

describe('Theme', () => {
  it('Colors contains all brand hex values', () => {
    expect(Colors.nightBlue).toBe('#0B2D5C');
    expect(Colors.burgundy).toBe('#8B0E2E');
    expect(Colors.comicRed).toBe('#E63946');
    expect(Colors.gold).toBe('#D4A017');
    expect(Colors.cream).toBe('#F9E8C9');
    expect(Colors.teal).toBe('#16A6C9');
    expect(Colors.comicYellow).toBe('#FFC72C');
  });

  it('Typography defines body, heading and caption sizes', () => {
    expect(typeof Typography.body).toBe('number');
    expect(typeof Typography.heading1).toBe('number');
    expect(typeof Typography.caption).toBe('number');
    expect(Typography.body).toBeGreaterThan(0);
  });

  it('Spacing values are multiples of 4', () => {
    Object.values(Spacing).forEach((v) => {
      expect(v % 4).toBe(0);
    });
  });
});
