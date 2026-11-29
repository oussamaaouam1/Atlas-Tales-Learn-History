import { continentAt, type Continent } from '../map/geography';

/** Passport tabs (design 10): the two Americas share a tab; Antarctica only appears when it has stories. */
export const passportTabs = ['africa', 'europe', 'asia', 'americas', 'oceania', 'antarctica'] as const;
export type PassportTab = typeof passportTabs[number];

export function tabForContinent(c: Continent): PassportTab {
  return c === 'northAmerica' || c === 'southAmerica' ? 'americas' : c;
}

export type PassportStory = { slug: string; location: { lat: number; lng: number } };
export type PassportData = { stamps: { slug: string; place: string; earnedAtMs: number }[]; inProgress: string[] };
export type PassportEntry =
  | { slug: string; status: 'earned'; place: string; earnedAtMs: number }
  | { slug: string; status: 'inProgress' | 'locked' };
export type PassportPage = { tab: PassportTab; collected: number; total: number; entries: PassportEntry[] };
export type Passport = { collected: number; total: number; pages: PassportPage[]; openTab: PassportTab };

/**
 * Groups released stories into passport pages by continent. Earned stamps come first (oldest first, like
 * a real passport filling up), then stories in progress, then silhouettes. Stamps for stories no longer
 * listed are ignored, so counts never exceed the catalogue.
 */
export function buildPassport(stories: readonly PassportStory[], data: PassportData): Passport {
  const stamps = new Map(data.stamps.map((s) => [s.slug, s]));
  const started = new Set(data.inProgress);
  const byTab = new Map<PassportTab, PassportEntry[]>();
  for (const story of stories) {
    const tab = tabForContinent(continentAt(story.location.lat, story.location.lng));
    const stamp = stamps.get(story.slug);
    const entry: PassportEntry = stamp
      ? { slug: story.slug, status: 'earned', place: stamp.place, earnedAtMs: stamp.earnedAtMs }
      : { slug: story.slug, status: started.has(story.slug) ? 'inProgress' : 'locked' };
    byTab.set(tab, [...(byTab.get(tab) ?? []), entry]);
  }
  const rank = (e: PassportEntry) => (e.status === 'earned' ? 0 : e.status === 'inProgress' ? 1 : 2);
  const pages = passportTabs
    .filter((tab) => tab !== 'antarctica' || byTab.has(tab))
    .map((tab) => {
      const entries = [...(byTab.get(tab) ?? [])].sort(
        (a, b) => rank(a) - rank(b) || (a.status === 'earned' && b.status === 'earned' ? a.earnedAtMs - b.earnedAtMs : 0),
      );
      return { tab, entries, total: entries.length, collected: entries.filter((e) => e.status === 'earned').length };
    });
  // Open on the page of the latest stamp; otherwise the first page that has stories.
  let latest: { tab: PassportTab; at: number } | null = null;
  for (const p of pages) for (const e of p.entries) if (e.status === 'earned' && (!latest || e.earnedAtMs > latest.at)) latest = { tab: p.tab, at: e.earnedAtMs };
  const openTab = latest?.tab ?? pages.find((p) => p.total > 0)?.tab ?? 'africa';
  return {
    pages,
    openTab,
    collected: pages.reduce((n, p) => n + p.collected, 0),
    total: pages.reduce((n, p) => n + p.total, 0),
  };
}
