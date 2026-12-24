import { pinRing, worldHighlights } from './mapHighlights';

const DAY = 86_400_000;
const now = 100 * DAY;
const story = (slug: string, releaseAt: number) => ({ slug, releaseAt, proEarlyAccessAt: releaseAt - 3 * DAY });

describe('world map highlights (#160)', () => {
  const library = [story('old', 10 * DAY), story('new-a', now - 2 * DAY), story('new-b', now - 1 * DAY), story('soon', now + DAY), story('reading', 20 * DAY)];

  test('the story being read comes first, then the newest releases; older stories stay in their continent', () => {
    const picked = worldHighlights(library, now, { completed: new Set(), isPro: false, continueSlug: 'reading' });
    expect(picked.map((s) => s.slug)).toEqual(['reading', 'new-b', 'new-a']);
  });

  test('Pro readers also see early access, and the list is capped', () => {
    const picked = worldHighlights(library, now, { completed: new Set(), isPro: true, continueSlug: null }, 2);
    expect(picked.map((s) => s.slug)).toEqual(['soon', 'new-b']);
  });

  test('a finished new story is no longer highlighted', () => {
    const picked = worldHighlights(library, now, { completed: new Set(['new-b']), isPro: false });
    expect(picked.map((s) => s.slug)).toEqual(['new-a']);
  });

  test('no highlights when nothing is new or being read', () => {
    expect(worldHighlights([story('old', 10 * DAY)], now, { completed: new Set(), isPro: false })).toEqual([]);
  });

  test('pin ring: reading wins, otherwise the badge', () => {
    expect(pinRing('new', true)).toBe('reading');
    expect(pinRing('completed', false)).toBe('completed');
    expect(pinRing(null, false)).toBe('plain');
  });
});
