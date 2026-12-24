import { storyBadge, type StoryBadge } from './storyBadge';

type MapStory = { slug: string; releaseAt: number; proEarlyAccessAt: number };

/**
 * The few stories the world map shows as pins (owner, BACKLOG #160): the one the child is reading, then Pro
 * early access, then the newest releases. Every other story waits inside its continent, so the world map
 * stays calm however large the library grows.
 */
export function worldHighlights<T extends MapStory>(
  stories: readonly T[],
  nowMs: number,
  reader: { completed: ReadonlySet<string>; isPro: boolean; continueSlug?: string | null },
  max = 3,
): T[] {
  const badge = (s: T) => storyBadge(s, nowMs, { completed: reader.completed.has(s.slug), isPro: reader.isPro });
  const reading = stories.filter((s) => s.slug === reader.continueSlug);
  const early = stories.filter((s) => s.slug !== reader.continueSlug && badge(s) === 'early');
  const fresh = stories
    .filter((s) => s.slug !== reader.continueSlug && badge(s) === 'new')
    .sort((a, b) => b.releaseAt - a.releaseAt);
  return [...reading, ...early, ...fresh].slice(0, max);
}

export type PinRing = 'reading' | 'new' | 'completed' | 'early' | 'plain';

/** Ring around a cover pin: reading wins (where to go back), then the story badge. */
export function pinRing(badge: StoryBadge, reading: boolean): PinRing {
  if (reading) return 'reading';
  return badge ?? 'plain';
}
