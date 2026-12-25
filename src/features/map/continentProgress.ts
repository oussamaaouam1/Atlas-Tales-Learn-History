import { continentAt, continents, type Continent } from './geography';

type MapStory = { slug: string; location: { lat: number; lng: number } };
export type ContinentProgress<T> = Record<Continent, { stories: T[]; progress: number | undefined }>;

/** Use the same released stories for the count, pins and paint. Until the catalogue and passport
 * are both ready, show the pins but don't treat a partial page as a finished continent. */
export function continentProgress<T extends MapStory>(
  stories: readonly T[],
  completed: ReadonlySet<string> | undefined,
): ContinentProgress<T> {
  const result = Object.fromEntries(
    continents.map((key) => [key, { stories: [] as T[], progress: undefined }]),
  ) as ContinentProgress<T>;
  for (const story of stories) {
    result[continentAt(story.location.lat, story.location.lng)].stories.push(story);
  }
  if (completed) {
    for (const entry of Object.values(result)) {
      const total = entry.stories.length;
      const finished = entry.stories.filter((story) => completed.has(story.slug)).length;
      entry.progress = total ? finished / total : 0;
    }
  }
  return result;
}

// Leave the drawing visible through the parchment even before the first stamp.
const MAX_PARCHMENT_OPACITY = 0.7;

export function parchmentOpacity(progress: number): number {
  return MAX_PARCHMENT_OPACITY * (1 - progress);
}

/** First visit, stale storage, new releases and reduced motion all go straight to the current art. */
export function paintTransition(saved: string | null, progress: number, reducedMotion: boolean) {
  const previous = saved?.trim() ? Number(saved) : NaN;
  const reveal = !reducedMotion && previous >= 0 && previous < progress;
  return { from: parchmentOpacity(reveal ? previous : progress), to: parchmentOpacity(progress) };
}
