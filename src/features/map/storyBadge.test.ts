import { NEW_FOR_MS, storyBadge } from './storyBadge';

const DAY = 86_400_000;
const story = { releaseAt: 10 * DAY, proEarlyAccessAt: 7 * DAY };
const free = { completed: false, isPro: false };
const pro = { completed: false, isPro: true };

test('new for 7 days after the public release, then plain', () => {
  expect(storyBadge(story, 10 * DAY, free)).toBe('new');
  expect(storyBadge(story, 10 * DAY + NEW_FOR_MS - 1, free)).toBe('new');
  expect(storyBadge(story, 10 * DAY + NEW_FOR_MS, free)).toBeNull();
});

test('early access only for Pro, between the early date and the public date', () => {
  expect(storyBadge(story, 8 * DAY, pro)).toBe('early');
  expect(storyBadge(story, 6 * DAY, pro)).toBeNull();
  expect(storyBadge(story, 8 * DAY, free)).toBeNull();
  expect(storyBadge(story, 10 * DAY, pro)).toBe('new');
});

test('completed wins over new and early', () => {
  expect(storyBadge(story, 10 * DAY, { completed: true, isPro: false })).toBe('completed');
  expect(storyBadge(story, 8 * DAY, { completed: true, isPro: true })).toBe('completed');
});
