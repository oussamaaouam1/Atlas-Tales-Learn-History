import { describe, expect, test } from 'vitest';
import { releaseDates } from './uploadStory';

const DAY = 86400000;
describe('release dates on upload (BACKLOG #48/#154)', () => {
  test('--release wins, with Pro early access 3 days before', () => {
    expect(releaseDates(10 * DAY, { releaseAt: 1, proEarlyAccessAt: 0 }, 99 * DAY)).toEqual({ releaseAt: 10 * DAY, proEarlyAccessAt: 7 * DAY, kept: false });
  });
  test('a re-upload without --release keeps the live dates', () => {
    expect(releaseDates(null, { releaseAt: 5 * DAY, proEarlyAccessAt: 2 * DAY }, 99 * DAY)).toEqual({ releaseAt: 5 * DAY, proEarlyAccessAt: 2 * DAY, kept: true });
  });
  test('a new story is released now', () => {
    expect(releaseDates(null, null, 99 * DAY)).toEqual({ releaseAt: 99 * DAY, proEarlyAccessAt: 96 * DAY, kept: false });
  });
});
