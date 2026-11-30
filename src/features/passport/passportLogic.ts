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

// ---------------------------------------------------------------------------------------------
// How each stamp is printed (BACKLOG #56): a stable look per story, like real border stamps that
// differ in shape, ink and angle. Derived from the slug so it never changes between visits.

export type StampShape = 'round' | 'rect' | 'oval';
export const STAMP_INKS = ['#B8322F', '#1F5FA8', '#17845A', '#6B3FA0', '#9A4E1C'] as const;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function stampLook(slug: string): { shape: StampShape; ink: string; rotate: number } {
  const h = hash(slug);
  const shapes: StampShape[] = ['round', 'rect', 'oval'];
  return {
    shape: shapes[h % 3]!,
    ink: STAMP_INKS[(h >>> 3) % STAMP_INKS.length]!,
    rotate: ((h >>> 7) % 21) - 10, // -10..10 degrees
  };
}

/** Stamps per booklet page, and where they sit on it (centre, as fractions of the page; x from the page start). */
export const SLOTS_PER_PAGE = 3;
export const PAGE_SLOTS = [
  { x: 0.3, y: 0.34 },
  { x: 0.7, y: 0.5 },
  { x: 0.34, y: 0.77 },
] as const;

/** Splits a continent's entries into two-page spreads. Like a real passport there are always blank
 * visa pages to turn to: at least MIN_SPREADS spreads. */
export const MIN_SPREADS = 2;
export function spreads<T>(entries: readonly T[]): [T[], T[]][] {
  const per = SLOTS_PER_PAGE * 2;
  const out: [T[], T[]][] = [];
  for (let i = 0; i < Math.max(1, entries.length); i += per) {
    out.push([entries.slice(i, i + SLOTS_PER_PAGE), entries.slice(i + SLOTS_PER_PAGE, i + per)]);
  }
  while (out.length < MIN_SPREADS) out.push([[], []]);
  return out;
}

/** Story year for the stamp ring: negative years are BC. */
export function stampYear(year: number): { year: number; bc: boolean } {
  return { year: Math.abs(year), bc: year < 0 };
}
