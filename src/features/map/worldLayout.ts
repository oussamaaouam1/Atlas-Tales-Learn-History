import { africaAspect, continentAt, europeAspect, placements, storyPoint, worldHeight, worldWidth, type Continent } from './geography';

type Point = { x: number; y: number };
type Rect = Point & { width: number; height: number };

const EUROPE_HEIGHT_SCALE = 1.32 * 1.08;
const AFRICA_HEIGHT_SCALE = 1.12;
const ANTARCTICA_ASPECT = 1400 / 286; // placeholder-antarctica-wide.webp
export const TILE_LIFT = 2.5;

/**
 * Fits the illustrated world to any screen shape without cropping or scrolling (owner, BACKLOG #18).
 * Each painted continent keeps its proportions (uniform size factor s) while the continents are
 * spread to fill the screen (positions use sx / sy): a little wider on phones, a little taller on iPad.
 */
export function worldLayout(width: number, height: number) {
  const sx = width / worldWidth;
  const sy = height / worldHeight;
  const s = Math.min(sx, sy);
  const baseTile = (continent: Continent): Rect => {
    const box = placements[continent];
    const w = box.width * s;
    const h = box.height * s;
    return { x: (box.x + box.width / 2) * sx - w / 2, y: (box.y + box.height / 2) * sy - h / 2, width: w, height: h };
  };
  // Anchor Europe above Africa with ocean visible throughout their independent lifts.
  const gap = Math.max(TILE_LIFT + 2, 8 * s);
  const original = baseTile('europe');
  const africa = baseTile('africa');
  const asia = baseTile('asia');
  const antarctica = baseTile('antarctica');
  const h = original.height * EUROPE_HEIGHT_SCALE;
  const w = h * europeAspect;
  africa.height *= AFRICA_HEIGHT_SCALE;
  const africaWidth = africa.height * africaAspect;
  africa.x += (africa.width - africaWidth) / 2;
  africa.width = africaWidth;
  africa.y = Math.max(africa.y, TILE_LIFT + h + gap);
  asia.x = Math.max(asia.x, africa.x + africa.width + gap);
  const europe = {
    x: Math.min(original.x + (original.width - w) / 2, asia.x - w - gap),
    y: africa.y - (gap + h),
    width: w, height: h,
  };
  // On short screens the ice shelf fits below the Indian Ocean. Keeping it
  // there leaves room for its Arabic label without shrinking the entire map.
  const south = africa.y + africa.height + gap;
  if (south + antarctica.height <= height) {
    antarctica.y = Math.max(antarctica.y, south);
  } else {
    const oceania = baseTile('oceania');
    antarctica.x = africa.x + africa.width + gap;
    antarctica.height = Math.min(antarctica.height, height - (oceania.y + oceania.height) - gap - 3);
    antarctica.width = antarctica.height * ANTARCTICA_ASPECT;
    antarctica.y = height - antarctica.height - 3;
  }
  // Close a third of the spare water on wider phones without joining the tiles.
  const spare = Math.max(0, asia.x - (europe.x + w) - gap);
  asia.x -= Math.min(18 * s, spare / 3);
  const tile = (continent: Continent): Rect => {
    if (continent === 'europe') return europe;
    if (continent === 'asia') return asia;
    if (continent === 'africa') return africa;
    if (continent === 'antarctica') return antarctica;
    return baseTile(continent);
  };
  /** Open-ocean positions (waves, boat, compass) spread with the continents. */
  const ocean = (p: Point): Point => ({ x: p.x * sx, y: p.y * sy });
  /** A story inside its continent artwork (approximate within the painting). */
  const story = (lat: number, lng: number): Point => {
    const continent = continentAt(lat, lng);
    const rect = tile(continent);
    const p = storyPoint(continent, lat, lng);
    return { x: rect.x + p.x * rect.width, y: rect.y + p.y * rect.height };
  };
  return { sx, sy, s, tile, ocean, story };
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
