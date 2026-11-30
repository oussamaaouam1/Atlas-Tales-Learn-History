/** Paper page-turn maths (BACKLOG #69), shared by PageCurl (drawing) and usePageTurn (gestures). */

/** Curl radius: 0 while the page lies flat, largest mid-turn, back to 0 when it lies flat again. */
export function curlRadius(fold: number, sheet: number): number {
  'worklet';
  const p = Math.min(1, Math.max(0, 1 - fold / sheet));
  return Math.max(0, sheet * 0.16 * Math.sin(Math.PI * p));
}

/** Fold value at which the sheet lies completely flat on the other side (no seam at the spine). */
export function foldEnd(_sheet: number): number {
  'worklet';
  return -1;
}

/** Which side's sheet turns: forward in left-to-right reading lifts the right-hand sheet. */
export function turnSide(by: 1 | -1, rtl: boolean): 1 | -1 {
  return (by > 0) !== rtl ? 1 : -1;
}

/** Swipe direction to page direction: in LTR a swipe to the left goes forward; mirrored in Arabic. */
export function swipeDirection(translationX: number, rtl: boolean): 1 | -1 {
  return (translationX < 0) !== rtl ? 1 : -1;
}

/** Fold position while dragging: the page edge follows the finger, so the fold moves half as far. */
export function dragFold(sheet: number, translationX: number): number {
  'worklet';
  return Math.max(foldEnd(sheet), Math.min(sheet, sheet - Math.abs(translationX) / 2));
}

/** Let go: finish the turn if dragged past half the sheet or flicked fast in the turning direction. */
export function shouldComplete(sheet: number, translationX: number, velocityX: number, by: 1 | -1, rtl: boolean): boolean {
  const towards = swipeDirection(translationX, rtl) === by;
  return towards && (Math.abs(translationX) > sheet * 0.5 || Math.abs(velocityX) > 800);
}
