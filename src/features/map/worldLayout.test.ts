import { continents, placements, storyPoint, worldWidth } from './geography';
import { worldLayout } from './worldLayout';

describe('worldLayout fits any screen without cropping', () => {
  test.each([
    ['phone landscape', 800, 390],
    ['iPad landscape', 1180, 820],
    ['very wide', 1400, 400],
    ['square-ish', 700, 650],
    ['Galaxy S25 Ultra below toolbar', 915, 412 - 52 - 16],
    ['iPhone below toolbar', 844 - 94, 390 - 52 - 21],
    ['iPad below toolbar', 1180, 820 - 52 - 24 - 21],
  ])('%s: every continent is fully on screen and keeps its proportions', (_, width, height) => {
    const layout = worldLayout(width, height);
    for (const continent of continents) {
      const rect = layout.tile(continent);
      expect(rect.x).toBeGreaterThanOrEqual(-0.01);
      expect(rect.y).toBeGreaterThanOrEqual(-0.01);
      expect(rect.x + rect.width).toBeLessThanOrEqual(width + 0.01);
      expect(rect.y + rect.height).toBeLessThanOrEqual(height + 0.01);
      const box = placements[continent];
      expect(rect.width / rect.height).toBeCloseTo(box.width / box.height, 5);
    }
  });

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

describe('connected world (#168)', () => {
  test.each([[915, 344], [750, 317], [1180, 723], [1400, 300]])('%d × %d stage keeps Europe large and neighbours joined', (w, h) => {
    const { tile, s, story } = worldLayout(w, h);
    const europe = tile('europe');
    const asia = tile('asia');
    const africa = tile('africa');
    const oceania = tile('oceania');
    expect(europe.width).toBeCloseTo(placements.europe.width * 1.5 * s);
    expect(europe.height).toBeCloseTo(placements.europe.height * 1.5 * s);
    // Transparent margins require some overlap for the painted edges to meet.
    const overlap = (a: number, b: number, min: number, max: number) => {
      expect((a - b) / s).toBeGreaterThan(min);
      expect((a - b) / s).toBeLessThan(max);
    };
    overlap(europe.x + europe.width, asia.x, 35, 55);
    overlap(europe.y + europe.height, africa.y, 20, 35);
    overlap(africa.x + africa.width, asia.x, 70, 90);
    overlap(asia.y + asia.height, oceania.y, 15, 30);
    overlap(tile('northAmerica').y + tile('northAmerica').height, tile('southAmerica').y, 5, 15);

    for (const [key, lat, lng] of [['europe', 41.9, 12.5], ['asia', 33.31, 44.37]] as const) {
      const pin = story(lat, lng);
      const rect = tile(key);
      const p = storyPoint(key, lat, lng);
      expect(pin.x).toBeCloseTo(rect.x + p.x * rect.width);
      expect(pin.y).toBeCloseTo(rect.y + p.y * rect.height);
    }
  });

  test('extra width beyond the Atlantic cap becomes equal ocean margins', () => {
    const regular = worldLayout(worldWidth, 510);
    const wide = worldLayout(1500, 510);
    const west = wide.tile('northAmerica').x - regular.tile('northAmerica').x;
    const east = wide.tile('asia').x - regular.tile('asia').x;
    expect(east - west).toBeLessThanOrEqual(worldWidth * 0.1);
    expect(west).toBeCloseTo(500 - east);
    expect(wide.ocean({ x: 500, y: 255 })).toEqual({ x: 750, y: 255 });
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
