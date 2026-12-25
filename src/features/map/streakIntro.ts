/** How long the full sentence shows when the app opens before the chip shrinks (owner, BACKLOG #167). */
export const STREAK_INTRO_MS = 3000;

let introShown = false;
/** True only the first time it is asked in an app session: the map's first appearance shows the full sentence. */
export function takeStreakIntro(): boolean {
  if (introShown) return false;
  introShown = true;
  return true;
}
/** Tests only. */
export function resetStreakIntro(): void {
  introShown = false;
}
