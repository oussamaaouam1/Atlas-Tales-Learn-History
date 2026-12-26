import sharp from 'sharp';
import { expect, test } from 'vitest';

import { continentAt, storyPoint } from '../src/features/map/geography';
import { placePin, WORLD_PIN_SIZE } from '../src/features/map/mapPlacement';
import { TILE_LIFT, worldLayout } from '../src/features/map/worldLayout';

// Independent landmark boxes measured on the original tile WebPs in pixels.
// Five released stories on 2026-12-26, plus Rome for the reading-pin preview.
test.each([
  ['Palermo', 38.1157, 13.3615, 'europe', 400, 708, 426, 723],
  ['Gibraltar', 36.1408, -5.3536, 'europe', 74, 706, 104, 730],
  ['Baghdad', 33.3152, 44.3661, 'asia', 95, 324, 126, 357],
  ['Timbuktu', 16.7735, -3.0074, 'africa', 168, 215, 202, 246],
  ['Nanjing', 32.0603, 118.7969, 'asia', 688, 331, 723, 366],
  ['Rome', 41.9028, 12.4964, 'europe', 402, 605, 427, 633],
] as const)('%s lands on the painted landmark at both zoom levels', async (_, lat, lng, key, x0, y0, x1, y1) => {
  expect(continentAt(lat, lng)).toBe(key);
  const { data, info } = await sharp(`assets/map/placeholder-${key}.webp`)
    .extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
  const point = storyPoint(key, lat, lng);
  const x = Math.round(point.x * info.width);
  const y = Math.round(point.y * info.height);
  expect(x).toBeGreaterThan(x0);
  expect(x).toBeLessThan(x1);
  expect(y).toBeGreaterThan(y0);
  expect(y).toBeLessThan(y1);
  expect(data[y * info.width + x]).toBeGreaterThan(200);

  for (const stage of [{ width: 915, height: 344 }, { width: 750, height: 317 }, { width: 1180, height: 723 }]) {
    const layout = worldLayout(stage.width, stage.height);
    const tile = layout.tile(key);
    if (key === 'europe') expect(tile.width / tile.height).toBeCloseTo(info.width / info.height, 6);
    const tip = placePin(layout.story(lat, lng), stage, WORLD_PIN_SIZE);
    expect(tip.x).toBeCloseTo(tile.x + point.x * tile.width);
    expect(tip.y).toBeCloseTo(tile.y + point.y * tile.height);
    // The artwork floats under the stationary pin. Check every pixel up to peak lift.
    const end = Math.round((tip.y - tile.y + TILE_LIFT) / tile.height * info.height);
    for (let row = y; row <= end; row++) {
      expect(data[row * info.width + x]).toBeGreaterThan(200);
    }
  }
});
