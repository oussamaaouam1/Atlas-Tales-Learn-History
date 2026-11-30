import { buildPassport } from './passportLogic';

const at = (slug: string, lat: number, lng: number) => ({ slug, location: { lat, lng } });
const stories = [
  at('timbuktu', 16.77, -3.0),
  at('giza', 29.98, 31.13),
  at('paris', 48.86, 2.35),
  at('tokyo', 35.68, 139.69),
  at('lima', -12.05, -77.04),
  at('new-york', 40.71, -74.0),
  at('sydney', -33.87, 151.21),
];

test('groups stories by continent, the Americas together, with counts', () => {
  const p = buildPassport(stories, { stamps: [{ slug: 'giza', place: 'Giza', earnedAtMs: 5 }], inProgress: ['timbuktu'] });
  expect(p.pages.map((x) => [x.tab, x.collected, x.total])).toEqual([
    ['africa', 1, 2], ['europe', 0, 1], ['asia', 0, 1], ['americas', 0, 2], ['oceania', 0, 1],
  ]);
  expect(p).toMatchObject({ collected: 1, total: 7, openTab: 'africa' });
});

test('earned stamps come first (oldest first), then in progress, then silhouettes', () => {
  const p = buildPassport(
    [at('a', 16, -3), at('b', 30, 31), at('c', 9, 38), at('d', 0, 20)],
    { stamps: [{ slug: 'c', place: 'C', earnedAtMs: 9 }, { slug: 'd', place: 'D', earnedAtMs: 2 }], inProgress: ['b'] },
  );
  expect(p.pages[0]?.entries.map((e) => [e.slug, e.status])).toEqual([['d', 'earned'], ['c', 'earned'], ['b', 'inProgress'], ['a', 'locked']]);
});

test('opens on the page of the latest stamp', () => {
  const p = buildPassport(stories, { stamps: [{ slug: 'giza', place: 'Giza', earnedAtMs: 1 }, { slug: 'tokyo', place: 'Tokyo', earnedAtMs: 8 }], inProgress: [] });
  expect(p.openTab).toBe('asia');
});

test('empty passport: all tabs at zero, stamps for unlisted stories ignored', () => {
  const p = buildPassport([], { stamps: [{ slug: 'gone', place: 'X', earnedAtMs: 1 }], inProgress: [] });
  expect(p).toMatchObject({ collected: 0, total: 0, openTab: 'africa' });
  expect(p.pages.map((x) => x.tab)).toEqual(['africa', 'europe', 'asia', 'americas', 'oceania']);
});

import { PAGE_SLOTS, SLOTS_PER_PAGE, STAMP_INKS, spreads, stampLook, stampYear } from './passportLogic';

test('each story always gets the same stamp look; looks vary between stories', () => {
  expect(stampLook('test-tariq-711')).toEqual(stampLook('test-tariq-711'));
  const looks = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(stampLook);
  expect(new Set(looks.map((l) => l.shape)).size).toBeGreaterThan(1);
  for (const l of looks) {
    expect(STAMP_INKS).toContain(l.ink);
    expect(Math.abs(l.rotate)).toBeLessThanOrEqual(10);
  }
});

test('entries fill spreads of two pages, three stamps a page, with blank pages after', () => {
  expect(PAGE_SLOTS).toHaveLength(SLOTS_PER_PAGE);
  expect(spreads([])).toEqual([[[], []], [[], []]]);
  expect(spreads([1, 2, 3, 4])).toEqual([[[1, 2, 3], [4]], [[], []]]);
  expect(spreads([1, 2, 3, 4, 5, 6, 7])).toEqual([[[1, 2, 3], [4, 5, 6]], [[7], []]]);
});

test('BC years', () => {
  expect(stampYear(711)).toEqual({ year: 711, bc: false });
  expect(stampYear(-2560)).toEqual({ year: 2560, bc: true });
});
