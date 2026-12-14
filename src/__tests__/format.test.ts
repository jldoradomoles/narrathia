import { compactCount, formatCount, formatRating } from '@/lib/format';

describe('formatRating', () => {
  it('writes one decimal with a comma', () => {
    expect(formatRating(4.8)).toBe('4,8');
    expect(formatRating(4)).toBe('4,0');
    expect(formatRating(4.25)).toBe('4,3');
  });
});

describe('formatCount', () => {
  it('groups thousands with dots', () => {
    expect(formatCount(1264)).toBe('1.264');
    expect(formatCount(1234567)).toBe('1.234.567');
    expect(formatCount(286)).toBe('286');
  });
});

describe('compactCount', () => {
  it('shortens thousands and millions', () => {
    expect(compactCount(1200)).toBe('1,2 K');
    expect(compactCount(1000)).toBe('1 K');
    expect(compactCount(2500000)).toBe('2,5 M');
  });

  it('keeps small numbers whole', () => {
    expect(compactCount(999)).toBe('999');
  });
});
