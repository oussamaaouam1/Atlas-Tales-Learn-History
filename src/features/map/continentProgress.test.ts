import { continentProgress, paintTransition, parchmentOpacity } from './continentProgress';
import { continents } from './geography';

const paris = { lat: 48.86, lng: 2.35 };
const stories = [
  { slug: 'first', location: paris },
  { slug: 'second', location: paris },
  { slug: 'third', location: { lat: 55.75, lng: 37.62 } },
  { slug: 'fourth', location: { lat: 55.03, lng: 82.92 } },
];

describe('continent painting', () => {
  test('empty continents and places with no stamps keep the drawing faintly visible', () => {
    const map = continentProgress(stories, new Set());
    for (const key of continents) expect(map[key].progress).toBe(0);
    expect(parchmentOpacity(0)).toBeGreaterThan(0);
    expect(parchmentOpacity(0)).toBeLessThan(1);
  });

  test('uses the map geography and counts stories even at shared pins, ignoring repeats and unrelated stamps', () => {
    const map = continentProgress(stories, new Set(['first', 'first', 'fourth', 'unreleased']));
    expect(map.europe.stories.map((s) => s.slug)).toEqual(['first', 'second', 'third']);
    expect(map.europe.progress).toBeCloseTo(1 / 3);
    expect(map.asia.progress).toBe(1);
    expect(map.africa.progress).toBe(0);
  });

  test('pending data leaves progress unknown without hiding stories', () => {
    const map = continentProgress(stories.slice(0, 1), undefined);
    expect(map.europe.stories).toHaveLength(1);
    expect(map.europe.progress).toBeUndefined();
    expect(map.asia.progress).toBeUndefined();
  });

  test('the wash thins evenly and disappears at completion', () => {
    expect(parchmentOpacity(1 / 3)).toBeCloseTo(parchmentOpacity(0) * 2 / 3);
    expect(parchmentOpacity(2 / 3)).toBeCloseTo(parchmentOpacity(0) / 3);
    expect(parchmentOpacity(1)).toBe(0);
  });

  test('each increase reveals colour once, including the first stamp and the last', () => {
    let saved = '0';
    for (const progress of [0.25, 0.5, 1]) {
      const target = parchmentOpacity(progress);
      expect(paintTransition(saved, progress, false)).toEqual({ from: parchmentOpacity(Number(saved)), to: target });
      saved = String(progress);
      expect(paintTransition(saved, progress, false)).toEqual({ from: target, to: target });
    }
  });

  test('reduced motion, missing or invalid history and a lower ratio after new releases are instant', () => {
    const target = parchmentOpacity(0.5);
    for (const saved of [null, '', 'broken', '-1', '1']) {
      expect(paintTransition(saved, 0.5, false)).toEqual({ from: target, to: target });
    }
    expect(paintTransition('0', 0.5, true)).toEqual({ from: target, to: target });
  });
});
