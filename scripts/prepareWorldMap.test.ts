import sharp from 'sharp';
import { expect, test } from 'vitest';

import { continentAt, continents } from '../src/features/map/geography';
import atlas from '../src/features/map/placeholder-world.json';
import { worldPoint, worldRegionAt } from '../src/features/map/worldProjection';

const base = 'assets/map/placeholder-world-';
const alpha = (file: string) => sharp(base + file + '.webp').extractChannel('alpha').raw().toBuffer();

test('the seven exported masks partition the full painting with no holes or double coverage', async () => {
  const art = await alpha('atlas');
  const combined = Buffer.alloc(art.length);
  for (const key of continents) {
    const mask = await alpha(key.replace('America', '-america') + '-mask');
    const rect = atlas.bounds[key];
    expect(mask.length).toBe(rect.width * rect.height);
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue;
      const index = (rect.y + Math.floor(i / rect.width)) * atlas.width + rect.x + i % rect.width;
      if (combined[index]) throw new Error(`Overlapping paint at pixel ${index}`);
      combined[index] = mask[i]!;
    }
  }
  expect(art.equals(combined)).toBe(true);
});

test('released places and atlas landmarks land on opaque pixels in the matching tap mask', async () => {
  const art = await alpha('atlas');
  const places = [
    [36.1408, -5.3536], // Gibraltar
    [32.0603, 118.7969], // Nanjing
    [16.7735, -3.0074], // Timbuktu
    [38.1157, 13.3615], // Palermo
    [33.3152, 44.3661], // Baghdad
    [41.9028, 12.4964], // Rome
    [48.8566, 2.3522], // Paris
    [49.9929, 8.2473], // Mainz
    [37.9838, 23.7275], // Athens
    [30.0444, 31.2357], // Cairo
    [37.5665, 126.978], // Seoul
    [34.3416, 108.9398], // Xi'an
    [26.9124, 75.7873], // Jaipur
    [28.3922, -80.6077], // Cape Canaveral
    [-13.532, -71.9675], // Cusco
    [-27.1127, -109.3497], // Easter Island
    [35.7595, -5.834], // Tangier
    [41.0082, 28.9784], // Istanbul
    [51.507, -0.128], // London
    [35.6762, 139.65], // Tokyo
    [-12.0464, -77.0428], // Lima
    [-33.8688, 151.2093], // Sydney
    [-33.9249, 18.4241], // Cape Town
    [14.7167, -17.4677], // Dakar
    [40.7128, -74.006], // New York
    [19.4326, -99.1332], // Mexico City
    [39.9042, 116.4074], // Beijing
    [28.6139, 77.209], // Delhi
    [55.7558, 37.6173], // Moscow
    [38.7223, -9.1393], // Lisbon
    [61.218, -149.9], // Anchorage
    [-34.604, -58.38], // Buenos Aires
    [-18.88, 47.51], // Madagascar
    [-41.2924, 174.7787], // New Zealand
  ] as const;
  const masks = new Map(await Promise.all(continents.map(async key =>
    [key, await alpha(key.replace('America', '-america') + '-mask')] as const
  )));
  for (const [lat, lng] of places) {
    const { x, y } = worldPoint(lat, lng);
    const key = continentAt(lat, lng);
    const rect = atlas.bounds[key];
    const pixel = (Math.round(y) - rect.y) * rect.width + Math.round(x) - rect.x;
    expect(art[Math.round(y) * atlas.width + Math.round(x)]).toBeGreaterThan(200);
    expect(masks.get(key)?.[pixel]).toBeGreaterThan(200);
    expect(worldRegionAt(x, y)).toBe(key);
  }
});
