/**
 * Paper page-turn maths (BACKLOG #69, #77), shared by PageCurl (drawing) and usePageTurn (gestures).
 *
 * A turn is described by `progress` (0 = page flat, 1 = turned over) and a `tilt` (radians): with a
 * tilt the page is lifted by a corner, so the fold starts diagonal and straightens as the page lands
 * on the spine, like a real page.
 */

export type CurlGeometry = {
  /** Fold position, measured along the fold's normal from the spine corner (px). */
  fold: number;
  /** Radius of the paper roll (px): 0 when flat, largest mid-turn. */
  radius: number;
  /** Current fold angle (radians); 0 = vertical fold. */
  angle: number;
};

/** Fold, roll radius and angle for a turn at `progress`, for a sheet `sheet` wide and `height` tall. */
export function curlGeometry(progress: number, sheet: number, height: number, tilt: number): CurlGeometry {
  'worklet';
  const p = Math.min(1, Math.max(0, progress));
  const angle = tilt * (1 - p);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  // The farthest sheet corner along the fold normal is where the page starts to lift;
  // the nearest (on the spine) is where it lands.
  const start = sheet * c + Math.max(0, height * s);
  const end = Math.min(0, height * s) - 1;
  return {
    fold: start + (end - start) * p,
    radius: Math.max(0, sheet * 0.16 * Math.sin(Math.PI * p)),
    angle,
  };
}

/** Tilts used for page turns: a third straight, otherwise lifted by the lower or upper corner. */
export function randomTilt(random: () => number = Math.random): number {
  const r = random();
  if (r < 1 / 3) return 0;
  const sign = r < 2 / 3 ? 1 : -1;
  return sign * (0.22 + random() * 0.18);
}

/** Tilt for a page dragged at height `y`: lower half lifts the lower corner, upper half the upper one. */
export function tiltForTouch(y: number, height: number): number {
  const offset = height > 0 ? y / height - 0.5 : 0;
  return Math.max(-0.4, Math.min(0.4, offset * 0.8));
}

/** Which side's sheet turns: forward in left-to-right reading lifts the right-hand sheet. */
export function turnSide(by: 1 | -1, rtl: boolean): 1 | -1 {
  return (by > 0) !== rtl ? 1 : -1;
}

/** Swipe direction to page direction: in LTR a swipe to the left goes forward; mirrored in Arabic. */
export function swipeDirection(translationX: number, rtl: boolean): 1 | -1 {
  return (translationX < 0) !== rtl ? 1 : -1;
}

/** Progress while dragging: the page edge follows the finger across both pages. */
export function dragProgress(sheet: number, translationX: number): number {
  'worklet';
  if (sheet <= 0) return 0;
  return Math.max(0, Math.min(1, Math.abs(translationX) / (1.6 * sheet)));
}

/** Let go: finish the turn if dragged past half the sheet or flicked fast in the turning direction. */
export function shouldComplete(sheet: number, translationX: number, velocityX: number, by: 1 | -1, rtl: boolean): boolean {
  const towards = swipeDirection(translationX, rtl) === by;
  return towards && (Math.abs(translationX) > sheet * 0.5 || Math.abs(velocityX) > 800);
}
