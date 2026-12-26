import { continentAt } from './geography';
import { worldPoint, worldRegionAt } from './worldProjection';

// Released catalogue on 2026-12-26, followed by calibration checks across the atlas.
// The boxes are independent landmarks on the painting, in master pixels.
test.each([
  ['Gibraltar', 36.1408, -5.3536, 'europe', 785, 280, 802, 290],
  ['Nanjing', 32.0603, 118.7969, 'asia', 1456, 305, 1483, 326],
  ['Timbuktu', 16.7735, -3.0074, 'africa', 805, 388, 840, 420],
  ['Palermo', 38.1157, 13.3615, 'europe', 918, 279, 944, 291],
  ['Baghdad', 33.3152, 44.3661, 'asia', 1104, 299, 1130, 323],
  ['Rome', 41.9, 12.5, 'europe', 910, 239, 934, 256],
  ['Cairo', 30, 31.2, 'africa', 1016, 329, 1041, 353],
  ['Cape Canaveral', 28.39, -80.61, 'northAmerica', 442, 321, 459, 340],
  ['Cusco', -13.53, -71.97, 'southAmerica', 510, 550, 537, 577],
  ['Easter Island', -27.1, -109.35, 'southAmerica', 353, 604, 372, 618],
  ['Sydney', -33.87, 151.21, 'oceania', 1590, 634, 1616, 660],
] as const)('%s lands in the correct painted region', (_, lat, lng, key, x0, y0, x1, y1) => {
  const { x, y } = worldPoint(lat, lng);
  expect(x).toBeGreaterThan(x0);
  expect(x).toBeLessThan(x1);
  expect(y).toBeGreaterThan(y0);
  expect(y).toBeLessThan(y1);
  expect(worldRegionAt(x, y)).toBe(key);
  expect(continentAt(lat, lng)).toBe(key);
});

test('Baghdad is in Mesopotamia between the Black Sea and the Persian Gulf', () => {
  const point = worldPoint(33.3152, 44.3661);
  expect(point.y).toBeGreaterThan(265);
  expect(point.y).toBeLessThan(325);
  expect(point.x).toBeGreaterThan(worldPoint(30, 31.2).x);
  expect(point.x).toBeLessThan(1145);
});

test('ocean and inland seas are clear, and the ice shelf opens Antarctica', () => {
  for (const [x, y] of [[650, 380], [870, 270], [1070, 247], [1085, 385], [-10, 30]] as const) {
    expect(worldRegionAt(x, y)).toBeUndefined();
  }
  expect(worldRegionAt(880, 850)).toBe('antarctica');
});
