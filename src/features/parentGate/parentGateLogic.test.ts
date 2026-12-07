import { isCorrect, makeChallenge, parseAnswer } from './parentGateLogic';

describe('parent gate', () => {
  test('factors are always between 6 and 9', () => {
    for (const r of [0, 0.24, 0.5, 0.99]) {
      const c = makeChallenge(() => r);
      expect(c.a).toBeGreaterThanOrEqual(6);
      expect(c.a).toBeLessThanOrEqual(9);
      expect(c.b).toBeGreaterThanOrEqual(6);
      expect(c.b).toBeLessThanOrEqual(9);
    }
  });

  test('accepts the right product in Western or Arabic-Indic digits', () => {
    const c = { a: 7, b: 8 };
    expect(isCorrect(c, '56')).toBe(true);
    expect(isCorrect(c, ' ٥٦ ')).toBe(true);
    expect(isCorrect(c, '54')).toBe(false);
    expect(isCorrect(c, '')).toBe(false);
  });

  test('rejects anything that is not a short number', () => {
    expect(parseAnswer('5a')).toBeNull();
    expect(parseAnswer('1234')).toBeNull();
    expect(parseAnswer('42')).toBe(42);
  });
});
