import { curlGeometry, dragProgress, randomTilt, shouldComplete, swipeDirection, tiltForTouch, turnSide } from './pageTurnLogic';

const SHEET = 300;
const HEIGHT = 200;

describe('curl geometry', () => {
  test('straight turn: flat at the start, curled mid-turn, flat and past the spine at the end', () => {
    const start = curlGeometry(0, SHEET, HEIGHT, 0);
    expect(start).toEqual({ fold: SHEET, radius: 0, angle: 0 });
    expect(curlGeometry(0.5, SHEET, HEIGHT, 0).radius).toBeCloseTo(SHEET * 0.16);
    const end = curlGeometry(1, SHEET, HEIGHT, 0);
    expect(end.fold).toBeLessThan(0);
    expect(end.radius).toBeLessThan(1e-9);
  });

  test('diagonal turn: starts tilted beyond the far lower corner and lands straight on the spine', () => {
    const tilt = 0.3;
    const start = curlGeometry(0, SHEET, HEIGHT, tilt);
    expect(start.angle).toBe(tilt);
    // the far lower corner is the last point touched by the fold: nothing curls at progress 0
    expect(start.fold).toBeCloseTo(SHEET * Math.cos(tilt) + HEIGHT * Math.sin(tilt));
    expect(curlGeometry(0.5, SHEET, HEIGHT, tilt).angle).toBeCloseTo(tilt / 2);
    expect(curlGeometry(1, SHEET, HEIGHT, tilt).angle).toBe(0);
  });

  test('upper-corner lift (negative tilt) also starts with nothing curled', () => {
    const start = curlGeometry(0, SHEET, HEIGHT, -0.3);
    expect(start.fold).toBeCloseTo(SHEET * Math.cos(-0.3));
  });
});

describe('tilts', () => {
  test('a third of turns are straight, others lift the lower or upper corner by 13–23°', () => {
    expect(randomTilt(() => 0.1)).toBe(0);
    const seq = [0.5, 0.5];
    const lower = randomTilt(() => seq.shift() ?? 0);
    expect(lower).toBeCloseTo(0.31);
    const seq2 = [0.9, 1];
    expect(randomTilt(() => seq2.shift() ?? 0)).toBeCloseTo(-0.4);
  });

  test('grabbing the page low lifts the lower corner, high lifts the upper one', () => {
    expect(tiltForTouch(HEIGHT, HEIGHT)).toBeCloseTo(0.4);
    expect(tiltForTouch(0, HEIGHT)).toBeCloseTo(-0.4);
    expect(tiltForTouch(HEIGHT / 2, HEIGHT)).toBe(0);
  });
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

test('dragging turns the page in step with the finger, within 0..1', () => {
  expect(dragProgress(SHEET, 0)).toBe(0);
  expect(dragProgress(SHEET, -240)).toBeCloseTo(0.5);
  expect(dragProgress(SHEET, -5000)).toBe(1);
});

test('letting go completes past half the sheet or on a fast flick, otherwise falls back', () => {
  expect(shouldComplete(SHEET, -200, 0, 1, false)).toBe(true);
  expect(shouldComplete(SHEET, -100, 0, 1, false)).toBe(false);
  expect(shouldComplete(SHEET, -60, -1200, 1, false)).toBe(true);
  expect(shouldComplete(SHEET, 200, 0, 1, false)).toBe(false);
});
