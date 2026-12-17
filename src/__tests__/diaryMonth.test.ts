import { currentMonthKey, formatDiaryMonth, formatShortDay, shiftMonth } from '@/lib/diaryMonth';

describe('diary months', () => {
  it('takes the local month of a date', () => {
    expect(currentMonthKey(new Date(2026, 11, 15))).toBe('2026-12');
    expect(currentMonthKey(new Date(2026, 0, 1))).toBe('2026-01');
  });

  it('moves across years', () => {
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-11', 0)).toBe('2026-11');
  });

  it('names a month with a capital letter', () => {
    expect(formatDiaryMonth('2026-11')).toBe('Noviembre 2026');
  });

  it('shortens a day', () => {
    expect(formatShortDay('2026-11-05')).toBe('5 nov');
    expect(formatShortDay('2026-12-20')).toBe('20 dic');
  });
});
