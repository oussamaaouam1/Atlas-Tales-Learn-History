/**
 * "Back in time" transition before a story (owner, BACKLOG #127): a year counter drawn in code over the
 * owner's video rolls back from today's year to the start of the story's era.
 */

/** When the counter starts rolling and how long it takes (the video lasts about 5 s and ends on cream). */
export const COUNT_DELAY_MS = 500;
export const COUNT_MS = 3400;
/** Never get stuck on the transition if the video fails to load or end. */
export const MAX_MS = 8000;

/** Ease-out: fast through the recent centuries, slowing down as it lands on the story's year. */
function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

/** The year to show `elapsedMs` after the screen opened, rolling from `fromYear` to `toYear`. */
export function yearAt(elapsedMs: number, fromYear: number, toYear: number): number {
  const t = Math.min(1, Math.max(0, (elapsedMs - COUNT_DELAY_MS) / COUNT_MS));
  return Math.round(fromYear + (toYear - fromYear) * easeOutCubic(t));
}

/** Year label parts: astronomical years below 1 are shown as "BC" (1 BC = 0 is not used by the stories). */
export function yearLabel(year: number): { year: number; bc: boolean } {
  return year < 0 ? { year: -year, bc: true } : { year, bc: false };
}
