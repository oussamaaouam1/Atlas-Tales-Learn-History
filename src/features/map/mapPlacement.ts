type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type Rect = Point & Size;

export const WORLD_PIN_SIZE = 40;
export const MAX_PIN_NUDGE = WORLD_PIN_SIZE;
const GAP = 9;
const EDGE = 4;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

/** The marker points up along the northern edge so its tip can stay on the place.
 * Only move a tip for edge clearance, never to get out of a label's way. */
export function placePin(place: Point, stage: Size, size: number, caption = false) {
  const radius = size / 2;
  const height = size + 8; // CoverPin's face and pointer
  const below = place.y < height + 4 + EDGE;
  const dx = clamp(place.x, radius + EDGE, stage.width - radius - 6 - EDGE) - place.x;
  const dy = clamp(place.y, EDGE, stage.height - EDGE - (caption ? 24 : 0)) - place.y;
  const distance = Math.hypot(dx, dy);
  const factor = distance > MAX_PIN_NUDGE ? MAX_PIN_NUDGE / distance : 1;
  const x = place.x + dx * factor;
  const y = place.y + dy * factor;
  // Include the badge that protrudes 6 dp towards the end and 4 dp above the face.
  const bounds = {
    x: x - radius, y: below ? y : y - height - 4,
    width: size + 6, height: below ? height : height + 4,
  };
  return { x, y, below, bounds };
}

/** Try the centre and padded obstacle edges, including diagonal gaps between two pins.
 * Prefer open water over putting the name on another continent. */
export function placeLabel(tile: Rect, label: Size, stage: Size, occupied: readonly Rect[], neighbors: readonly Rect[] = []): Rect {
  const { width, height } = label;
  const cx = tile.x + (tile.width - width) / 2;
  const cy = tile.y + (tile.height - height) / 2;
  const xs = [clamp(cx, EDGE, stage.width - width - EDGE)];
  const ys = [clamp(cy, EDGE, stage.height - height - EDGE)];
  for (const box of occupied) {
    xs.push(box.x - width - GAP, box.x + box.width + GAP);
    ys.push(box.y - height - GAP, box.y + box.height + GAP);
  }
  let best = { x: xs[0]!, y: ys[0]!, width, height };
  let distance = Infinity;
  for (const x of xs) {
    for (const y of ys) {
      if (x < EDGE || y < EDGE || x + width > stage.width - EDGE || y + height > stage.height - EDGE) continue;
      // The centre can be in the Mediterranean while the chip covers northern Africa.
      const overNeighbor = neighbors.some((box) =>
        x + width > box.x && x < box.x + box.width &&
        y + height > box.y && y < box.y + box.height
      );
      const d = (x - cx) ** 2 + (y - cy) ** 2 + (overNeighbor ? stage.width ** 2 : 0);
      if (d >= distance) continue;
      if (occupied.some((box) =>
        x + width + GAP > box.x && x < box.x + box.width + GAP &&
        y + height + GAP > box.y && y < box.y + box.height + GAP
      )) continue;
      best = { x, y, width, height };
      distance = d;
    }
  }
  return best;
}
