import { continentAt, placements, storyPoint, worldHeight, worldWidth, type Continent } from './geography';

type Point = { x: number; y: number };
type Rect = Point & { width: number; height: number };

const EUROPE_SCALE = 1.5;
const MAX_ATLANTIC_SPREAD = 0.08;

// Origins in the 1000 × 510 world, aligned to the painted coastlines (#168).
// Reuse the original painting sizes without changing the onboarding backdrop.
const worldTiles: Record<Continent, Point & { scale?: number }> = {
  northAmerica: { x: 10, y: 16 },
  southAmerica: { x: 163, y: 237 },
  europe: { x: 319, y: 9, scale: EUROPE_SCALE },
  africa: { x: 449, y: 198 },
  asia: { x: 594, y: 75, scale: 1.07 },
  oceania: { x: 751, y: 313 },
  antarctica: { x: 287, y: 432 },
};

/** Fit the whole world below the toolbar (#18). Only the Atlantic widens a little on
 * wide phones. Connected continents move together and the rest becomes ocean margin. */
export function worldLayout(width: number, height: number) {
  const s = Math.min(width / worldWidth, height / worldHeight);
  const origin = { x: (width - worldWidth * s) / 2, y: (height - worldHeight * s) / 2 };
  const shift = Math.min(origin.x, worldWidth * s * MAX_ATLANTIC_SPREAD / 2);
  const ocean = (p: Point): Point => ({ x: origin.x + p.x * s, y: origin.y + p.y * s });
  const tile = (continent: Continent): Rect => {
    const anchor = worldTiles[continent];
    const { x, y } = ocean(anchor);
    const west = continent === 'northAmerica' || continent === 'southAmerica';
    const offset = continent === 'antarctica' ? 0 : west ? -shift : shift;
    const box = placements[continent];
    const scale = s * (anchor.scale ?? 1);
    return { x: x + offset, y, width: box.width * scale, height: box.height * scale };
  };
  /** A story inside its continent artwork (approximate within the painting). */
  const story = (lat: number, lng: number): Point => {
    const continent = continentAt(lat, lng);
    const rect = tile(continent);
    const p = storyPoint(continent, lat, lng);
    return { x: rect.x + p.x * rect.width, y: rect.y + p.y * rect.height };
  };
  return { origin, s, tile, ocean, story };
}
export type WorldLayout = ReturnType<typeof worldLayout>;

/** Story pin colour per continent (Bright Explorer palette; owner, BACKLOG #20). */
export const continentPinColor: Record<Continent, string> = {
  northAmerica: '#1C5BD9', // voyage blue
  southAmerica: '#17845A', // palm green
  europe: '#7A4DD8', // purple
  africa: '#FF7A3D', // tangerine
  asia: '#C62F2F', // red
  oceania: '#E0A100', // deep sunny yellow (readable white centre)
  antarctica: '#2A9DB8', // glacier teal
};

/**
 * Offsets that fan several pins at one place into a small arc, so each story stays visible and
 * tappable (instead of one pin with a number). Centred on the place; outer pins sit slightly lower.
 */
export function fanOffsets(count: number, spacing = 18): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const d = i - (count - 1) / 2;
    return { x: d * spacing, y: Math.abs(d) * 4 };
  });
}
