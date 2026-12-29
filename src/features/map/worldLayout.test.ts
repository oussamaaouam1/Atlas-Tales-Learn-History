import { continents, placements } from './geography';
import { TILE_LIFT, worldLayout } from './worldLayout';

describe('worldLayout fits any screen without cropping', () => {
  test.each([
    ['phone landscape', 800, 390],
    ['iPad landscape', 1180, 820],
    ['very wide', 1400, 400],
    ['square-ish', 700, 650],
  ])('%s: every continent is fully on screen and keeps its proportions', (_, width, height) => {
    const layout = worldLayout(width, height);
    for (const continent of continents) {
      const rect = layout.tile(continent);
      expect(rect.x).toBeGreaterThanOrEqual(-0.01);
      expect(rect.y).toBeGreaterThanOrEqual(-0.01);
      expect(rect.x + rect.width).toBeLessThanOrEqual(width + 0.01);
      expect(rect.y + rect.height).toBeLessThanOrEqual(height + 0.01);
      const box = placements[continent];
      const aspect = continent === 'europe' ? 850 / 785 : continent === 'africa' ? 793 / 850
        : continent === 'northAmerica' ? 816 / 850 : continent === 'southAmerica' ? 583 / 850
        : continent === 'antarctica' && rect.x > width / 2 ? 1400 / 286 : box.width / box.height;
      expect(rect.width / rect.height).toBeCloseTo(aspect, 5);
    }
  });

  // Stage width, stage height, toolbar height and previous screen top of Europe
  // (all excluding safe area insets). The iPad retains its full toolbar padding.
  test.each([[915, 349, 47, 55], [750, 322, 47, 55], [1180, 723, 52, 77], [800, 408, 47, 55]])(
    '%d × %d keeps larger Europe above Africa and clear of the toolbar even at peak lift',
    (width, height, toolbar, previousTop) => {
      const { tile, s } = worldLayout(width, height);
      const europe = tile('europe');
      const africa = tile('africa');
      const original = placements.europe;
      expect(europe.height).toBeCloseTo(original.height * 1.32 * 1.08 * s);
      expect(africa.height).toBeCloseTo(placements.africa.height * 1.12 * s);
      expect(toolbar + europe.y).toBeLessThan(previousTop - 5);
      expect(europe.y - TILE_LIFT).toBeGreaterThanOrEqual(0);
      expect(europe.x + europe.width).toBeLessThan(tile('asia').x);
      expect(europe.x).toBeGreaterThanOrEqual(tile('northAmerica').x + tile('northAmerica').width);
      const ocean = africa.y - (europe.y + europe.height);
      expect(ocean - TILE_LIFT).toBeGreaterThanOrEqual(2);
      expect(ocean).toBeLessThan(12);
      const ice = tile('antarctica');
      expect(ice.y + ice.height).toBeLessThanOrEqual(height);
      expect(ice.x + ice.width).toBeLessThanOrEqual(width);
      if (ice.y - TILE_LIFT < africa.y + africa.height) {
        expect(ice.x).toBeGreaterThan(africa.x + africa.width);
        expect(ice.y - TILE_LIFT).toBeGreaterThan(tile('oceania').y + tile('oceania').height);
      }
    },
  );

  test('the S25 keeps the other five tiles at their #179 positions and sizes', () => {
    const { tile } = worldLayout(915, 349);
    const expected = {
      europe: [405.621, 2.5, 153.169, 141.456],
      africa: [382.606, 149.430, 158.023, 169.381],
      asia: [580.473, 13.002, 245.669, 166.288],
      oceania: [698.477, 173.816, 153.971, 121.124],
      antarctica: [546.103, 300.414, 223.150, 45.586],
    } as const;
    for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
      const { x, y, width, height } = tile(key);
      const [x0, y0, w, h] = expected[key];
      expect(x).toBeCloseTo(x0);
      expect(y).toBeCloseTo(y0);
      expect(width).toBeCloseTo(w);
      expect(height).toBeCloseTo(h);
    }
  });

  test.each([[915, 349], [750, 322], [1180, 723]])(
    '%d x %d enlarges and lowers the Americas while keeping the Atlantic clear',
    (width, height) => {
      const { tile, s, sy } = worldLayout(width, height);
      for (const key of ['northAmerica', 'southAmerica'] as const) {
        const rect = tile(key);
        const old = placements[key];
        expect(rect.width * rect.height).toBeCloseTo(old.width * old.height * s * s * 1.09);
        expect(rect.y + rect.height / 2).toBeGreaterThan((old.y + old.height / 2) * sy);
        expect(rect.y).toBeGreaterThanOrEqual(TILE_LIFT);
        expect(rect.y + rect.height).toBeLessThan(height);
        expect(rect.x).toBeGreaterThan(0);
        expect(rect.x + rect.width).toBeLessThan(Math.min(tile('africa').x, tile('europe').x));
      }
    },
  );

  test('a story lands inside its continent artwork', () => {
    const layout = worldLayout(800, 390);
    const timbuktu = layout.story(16.77, -3.0);
    const africa = layout.tile('africa');
    expect(timbuktu.x).toBeGreaterThan(africa.x);
    expect(timbuktu.x).toBeLessThan(africa.x + africa.width);
    expect(timbuktu.y).toBeGreaterThan(africa.y);
    expect(timbuktu.y).toBeLessThan(africa.y + africa.height);
  });
});

import { continentPinColor, fanOffsets } from './worldLayout';

describe('story pins', () => {
  test('every continent has its own pin colour', () => {
    const colours = continents.map((c) => continentPinColor[c]);
    expect(new Set(colours).size).toBe(continents.length);
  });

  test('a single story sits exactly on its place', () => {
    expect(fanOffsets(1)).toEqual([{ x: 0, y: 0 }]);
  });

  test('several stories fan out symmetrically around the place', () => {
    const offsets = fanOffsets(3, 18);
    expect(offsets.map((o) => o.x)).toEqual([-18, 0, 18]);
    expect(offsets[0]!.y).toBe(offsets[2]!.y);
    expect(offsets[1]!.y).toBe(0);
  });
});
