import { readFileSync } from 'fs';
import { join } from 'path';
import { FIRST_ANNUAL_YEAR, annualCloseAt, madridYear, yearsToClose } from '../../api/_annualReading';

const at = (iso: string) => new Date(iso);

describe('annual reading dates', () => {
  it('starts in 2026', () => {
    expect(FIRST_ANNUAL_YEAR).toBe(2026);
  });

  it('follows the calendar year in Madrid', () => {
    expect(madridYear(at('2026-12-31T22:59:00Z'))).toBe(2026);
    expect(madridYear(at('2026-12-31T23:00:00Z'))).toBe(2027);
  });

  it('closes on 31 December at noon, Spanish time', () => {
    expect(annualCloseAt(2026).toISOString()).toBe('2026-12-31T11:00:00.000Z');
  });

  it('lists the years whose cut-off has gone by', () => {
    expect(yearsToClose(at('2026-06-01T00:00:00Z'))).toEqual([]);
    expect(yearsToClose(at('2026-12-31T10:59:59Z'))).toEqual([]);
    expect(yearsToClose(at('2026-12-31T11:00:00Z'))).toEqual([2026]);
    expect(yearsToClose(at('2027-01-02T09:00:00Z'))).toEqual([2026]);
    expect(yearsToClose(at('2027-12-31T12:00:00Z'))).toEqual([2026, 2027]);
  });
});

describe('annual reading tables', () => {
  const root = join(__dirname, '..', '..');
  it('are in the schema and in migration 007', () => {
    const schema = readFileSync(join(root, 'db', 'schema.sql'), 'utf8');
    expect(schema).toContain('CREATE TABLE annual_reading_winners');
    expect(schema).toContain('CREATE TABLE annual_reading_results');
    const migration = readFileSync(join(root, 'db', 'migrations', '007-annual-reading.sql'), 'utf8');
    expect(migration).toContain('CREATE TABLE IF NOT EXISTS annual_reading_winners');
    expect(migration).toContain('CREATE TABLE IF NOT EXISTS annual_reading_results');
  });
});
