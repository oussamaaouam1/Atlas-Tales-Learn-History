import type { Continent } from './geography';
import atlas from './placeholder-world.json';
import { worldPoint, worldRegionAt } from './worldProjection';

type Point = { x: number; y: number };
type Rect = Point & { width: number; height: number };

// Main land masses in master pixels. Outlying islands belong to the tap and paint
// masks but should not pull a label out to sea (especially across the date line).
const labelAreas: Record<Continent, Rect> = {
  northAmerica: { x: 115, y: 70, width: 445, height: 300 },
  southAmerica: { x: 470, y: 414, width: 225, height: 310 },
  europe: { x: 760, y: 90, width: 320, height: 200 },
  africa: { x: 730, y: 300, width: 416, height: 378 },
  asia: { x: 1100, y: 85, width: 570, height: 345 },
  oceania: { x: 1390, y: 530, width: 260, height: 180 },
  antarctica: { x: 50, y: 786, width: 1674, height: 83 },
};

/** Fit the entire painting in the stage below the toolbar. Mask bounds and touch
 * events are local to the painting. Labels, pins and ocean life use stage coordinates. */
export function worldLayout(width: number, height: number) {
  const scale = Math.min(width / atlas.width, height / atlas.height);
  const frame = { width: atlas.width * scale, height: atlas.height * scale };
  const origin = { x: (width - frame.width) / 2, y: (height - frame.height) / 2 };
  const s = frame.width / 1000;
  const ocean = (p: Point): Point => ({ x: origin.x + p.x * s, y: origin.y + p.y * s });
  const rect = (r: Rect, offset: Point): Rect => ({
    x: offset.x + r.x * scale, y: offset.y + r.y * scale,
    width: r.width * scale, height: r.height * scale,
  });
  const mask = (key: Continent) => rect(atlas.bounds[key], { x: 0, y: 0 });
  const labelArea = (key: Continent) => rect(labelAreas[key], origin);
  const regionAt = (x: number, y: number) => worldRegionAt(x / scale, y / scale);
  const story = (lat: number, lng: number): Point => {
    const p = worldPoint(lat, lng);
    return { x: origin.x + p.x * scale, y: origin.y + p.y * scale };
  };
  return { origin, frame, s, mask, labelArea, regionAt, ocean, story };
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
