/**
 * Cloudflare R2 layout for a story (owner, BACKLOG #47), easy to browse and manage by hand:
 *
 *   stories/<slug>/cover.webp
 *   stories/<slug>/images/1.webp … N.webp      (story order: page, then order on the page)
 *   stories/<slug>/audio/AR|FR|ES|EN/<page>.m4a
 *
 * Stored URLs carry a short content version (?v=…) so a re-uploaded file is fetched fresh by phones
 * and the CDN even though its name stays the same.
 */
import type { Story } from './storySchema';

export function imageNumbers(story: Pick<Story, 'images'>): Record<string, number> {
  const ordered = [...story.images].sort((a, b) => a.page - b.page || a.order - b.order);
  return Object.fromEntries(ordered.map((image, i) => [image.id, i + 1]));
}

/** R2 object key for a local story file (cover.webp, images/<id>.webp, audio/<lang>/<page>.m4a). */
export function r2Key(slug: string, file: string, numbers: Record<string, number>): string {
  if (file === 'cover.webp') return `stories/${slug}/cover.webp`;
  const image = /^images\/(.+)\.webp$/.exec(file);
  if (image) {
    const n = numbers[image[1]!];
    if (!n) throw new Error(`Unknown image: ${file}`);
    return `stories/${slug}/images/${n}.webp`;
  }
  const audio = /^audio\/(ar|fr|es|en)\/(\d+)\.m4a$/.exec(file);
  if (audio) return `stories/${slug}/audio/${audio[1]!.toUpperCase()}/${audio[2]}.m4a`;
  throw new Error(`Unexpected story file: ${file}`);
}

/** Public URL with a cache-busting version from the file's content hash. */
export function versionedUrl(base: string, key: string, contentHash: string): string {
  return `${base.replace(/\/$/, '')}/${key}?v=${contentHash.slice(0, 12)}`;
}

/** Old objects to remove after a successful upload: anything under the story that is not in the new layout. */
export function staleKeys(existing: readonly string[], current: ReadonlySet<string>, slug: string): string[] {
  const prefix = `stories/${slug}/`;
  return existing.filter((key) => key.startsWith(prefix) && !current.has(key));
}
