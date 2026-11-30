import { curlRadius, dragFold, foldEnd, shouldComplete, swipeDirection, turnSide } from './pageTurnLogic';

const SHEET = 300;

test('the page is flat before and after the turn, curled in the middle', () => {
  expect(curlRadius(SHEET, SHEET)).toBe(0);
  expect(curlRadius(foldEnd(SHEET), SHEET)).toBeLessThan(1);
  expect(curlRadius(SHEET / 2, SHEET)).toBeCloseTo(SHEET * 0.16);
});

test('forward lifts the right sheet in LTR and the left sheet in Arabic', () => {
  expect(turnSide(1, false)).toBe(1);
  expect(turnSide(-1, false)).toBe(-1);
  expect(turnSide(1, true)).toBe(-1);
  expect(turnSide(-1, true)).toBe(1);
});

test('swiping left goes forward in LTR; swiping right goes forward in Arabic', () => {
  expect(swipeDirection(-40, false)).toBe(1);
  expect(swipeDirection(40, false)).toBe(-1);
  expect(swipeDirection(40, true)).toBe(1);
});

test('dragging moves the fold half as far as the finger, within the turn', () => {
  expect(dragFold(SHEET, 0)).toBe(SHEET);
  expect(dragFold(SHEET, -200)).toBe(200);
  expect(dragFold(SHEET, -5000)).toBe(foldEnd(SHEET));
});

test('letting go completes past half the sheet or on a fast flick, otherwise falls back', () => {
  expect(shouldComplete(SHEET, -200, 0, 1, false)).toBe(true);
  expect(shouldComplete(SHEET, -100, 0, 1, false)).toBe(false);
  expect(shouldComplete(SHEET, -60, -1200, 1, false)).toBe(true);
  // dragged back the other way: never completes
  expect(shouldComplete(SHEET, 200, 0, 1, false)).toBe(false);
});
