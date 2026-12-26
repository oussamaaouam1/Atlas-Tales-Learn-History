import { continents } from './geography';
import { continentPinColor, fanOffsets, worldLayout } from './worldLayout';

describe('one continuous painting below the toolbar', () => {
  test.each([
    ['Galaxy S25 Ultra', 915, 412 - 52 - 16],
    ['iPhone', 844 - 94, 390 - 52 - 21],
    ['iPad', 1180, 820 - 52 - 24 - 21],
    ['compact landscape', 800, 390],
    ['very wide', 1400, 300],
    ['square-ish', 700, 650],
  ])('%s fits the whole atlas, its masks and the projected taps', (_, width, height) => {
    const layout = worldLayout(width, height);
    const { frame, origin, regionAt } = layout;
    expect(frame.width).toBeCloseTo(Math.min(width, height * 2));
    expect(frame.width / frame.height).toBeCloseTo(2);
    expect(origin.x * 2 + frame.width).toBeCloseTo(width);
    expect(origin.y * 2 + frame.height).toBeCloseTo(height);
    for (const key of continents) {
      const rect = layout.mask(key);
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(frame.width);
      expect(rect.y + rect.height).toBeLessThanOrEqual(frame.height);
    }
    for (const [key, lat, lng] of [
      ['europe', 41.9, 12.5], ['asia', 33.3152, 44.3661], ['africa', 16.77, -3],
      ['northAmerica', 28.39, -80.61], ['southAmerica', -13.53, -71.97], ['oceania', -33.87, 151.21],
    ] as const) {
      const pin = layout.story(lat, lng);
      expect(regionAt(pin.x - origin.x, pin.y - origin.y)).toBe(key);
    }
    expect(regionAt(frame.width / 2, frame.height * 0.95)).toBe('antarctica');
    expect(regionAt(frame.width / 10, frame.height * 0.7)).toBeUndefined();
  });

  test('spare width adds ocean without moving the pins relative to the land', () => {
    const compact = worldLayout(1000, 500);
    const wide = worldLayout(1500, 500);
    for (const [lat, lng] of [[41.9, 12.5], [33.31, 44.37], [-13.53, -71.97]] as const) {
      const pin = compact.story(lat, lng);
      expect(wide.story(lat, lng)).toEqual({ x: pin.x + 250, y: pin.y });
    }
  });
});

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
