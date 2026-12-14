import { COUNT_DELAY_MS, COUNT_MS, yearAt, yearLabel } from './timeTravelLogic';

describe('back-in-time year counter', () => {
  test('holds today\'s year, rolls back, and lands exactly on the story year', () => {
    expect(yearAt(0, 2026, 762)).toBe(2026);
    expect(yearAt(COUNT_DELAY_MS, 2026, 762)).toBe(2026);
    expect(yearAt(COUNT_DELAY_MS + COUNT_MS, 2026, 762)).toBe(762);
    expect(yearAt(60_000, 2026, 762)).toBe(762);
  });

  test('moves fast at first and slows down near the end (ease-out)', () => {
    const half = yearAt(COUNT_DELAY_MS + COUNT_MS / 2, 2026, 762);
    // Halfway in time, more than halfway in years.
    expect(2026 - half).toBeGreaterThan((2026 - 762) / 2);
    const values = [0.2, 0.4, 0.6, 0.8, 1].map((f) => yearAt(COUNT_DELAY_MS + COUNT_MS * f, 2026, 762));
    values.reduce((prev, v) => {
      expect(v).toBeLessThanOrEqual(prev);
      return v;
    }, 2026);
  });

  test('crosses into BC years', () => {
    expect(yearAt(COUNT_DELAY_MS + COUNT_MS, 2026, -1332)).toBe(-1332);
    expect(yearLabel(-1332)).toEqual({ year: 1332, bc: true });
    expect(yearLabel(1903)).toEqual({ year: 1903, bc: false });
  });
});
