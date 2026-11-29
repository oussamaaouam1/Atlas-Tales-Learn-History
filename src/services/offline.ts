/**
 * Offline storage (BUILD_GUIDE §7.3):
 *   documentDirectory/stories/<storyId>/media/{cover.webp, images/<n>.webp}   (shared by all languages)
 *   documentDirectory/stories/<storyId>/<lang>/{manifest.json, audio/<page>.m4a}
 * plus a small streaming cache for upcoming narration (Paths.cache/narration).
 */
import { Directory, File, Paths } from 'expo-file-system';

import { downloadOrder, imageFileNames, localizeStory, type ReaderStoryData } from '../features/offline/offlineLogic';
import type { Language } from '../i18n/languages';

export interface DownloadManifest<T extends ReaderStoryData = ReaderStoryData> {
  version: 1;
  slug: string;
  storyId: string;
  language: Language;
  title: Record<Language, string>;
  savedAtMs: number;
  bytes: number;
  /** Story data with local file URIs for this language (opens with no connection). */
  data: T;
}

const root = () => new Directory(Paths.document, 'stories');
const storyDir = (storyId: string, language: Language) => new Directory(Paths.document, 'stories', storyId, language);
const mediaDir = (storyId: string) => new Directory(Paths.document, 'stories', storyId, 'media');

function ensure(dir: Directory) {
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
}

/**
 * Downloads into a temporary .part file and renames it when complete, so a half-downloaded file is never
 * mistaken for a finished one (a partial narration file plays silence).
 */
async function downloadTo(url: string, file: File) {
  if (file.exists && file.size > 0) return;
  ensure(file.parentDirectory);
  const part = new File(file.parentDirectory, `${file.name}.part`);
  if (part.exists) part.delete();
  await File.downloadFileAsync(url, part, { idempotent: true });
  if (file.exists) file.delete();
  part.moveSync(file);
}

/**
 * Downloads a whole story in one language, pages near `fromPage` first (sliding window). Resumable:
 * files already on the phone are skipped. Writes the manifest last, so a story only counts as
 * downloaded when every file is there.
 */
export async function downloadStory<T extends ReaderStoryData>(
  data: T,
  language: Language,
  options: { fromPage?: number; onProgress?: (done: number, total: number) => void; isCancelled?: () => boolean } = {},
): Promise<DownloadManifest<T> | null> {
  const dir = storyDir(data.story._id, language);
  const media = mediaDir(data.story._id);
  ensure(dir);
  ensure(media);
  // Art is shared by all languages (a second language only downloads its narration).
  const fileFor = (path: string) => (path.startsWith('audio/') ? new File(dir, path) : new File(media, path));
  const names = imageFileNames(data.images);
  const pageCount = data.pages.length;
  const jobs: { url: string; path: string }[] = [{ url: data.story.coverImageUrl, path: 'cover.webp' }];
  for (const page of downloadOrder(pageCount, options.fromPage ?? 1)) {
    for (const image of data.images.filter((i) => i.page === page)) jobs.push({ url: image.url, path: names.get(image)! });
    const p = data.pages.find((x) => x.page === page);
    if (p) jobs.push({ url: p.audio[language].url, path: `audio/${page}.m4a` });
  }
  let done = 0;
  options.onProgress?.(0, jobs.length);
  for (const job of jobs) {
    if (options.isCancelled?.()) return null;
    await downloadTo(job.url, fileFor(job.path));
    done++;
    options.onProgress?.(done, jobs.length);
  }
  const manifest: DownloadManifest<T> = {
    version: 1,
    slug: data.story.slug,
    storyId: data.story._id,
    language,
    title: (data.story as unknown as { title: Record<Language, string> }).title,
    savedAtMs: Date.now(),
    bytes: dir.size ?? 0,
    data: localizeStory(data, language, (path) => fileFor(path).uri),
  };
  await new File(dir, 'manifest.json').write(JSON.stringify(manifest));
  return manifest;
}

/** All complete downloads (a manifest exists), newest first. */
export async function listDownloads(): Promise<DownloadManifest[]> {
  const base = root();
  if (!base.exists) return [];
  const found: DownloadManifest[] = [];
  for (const storyEntry of base.list()) {
    if (!(storyEntry instanceof Directory)) continue;
    for (const langEntry of storyEntry.list()) {
      if (!(langEntry instanceof Directory)) continue;
      const manifest = new File(langEntry, 'manifest.json');
      if (!manifest.exists) continue;
      try {
        const parsed = JSON.parse(await manifest.text()) as DownloadManifest;
        found.push({ ...parsed, bytes: langEntry.size ?? parsed.bytes });
      } catch {
        // A damaged manifest is ignored; the files can be removed from Settings.
      }
    }
  }
  return found.sort((a, b) => b.savedAtMs - a.savedAtMs);
}

/** The downloaded copy of a story, preferring `language`. */
export async function findDownload(slug: string, language?: Language): Promise<DownloadManifest | null> {
  const all = (await listDownloads()).filter((d) => d.slug === slug);
  return all.find((d) => d.language === language) ?? all[0] ?? null;
}

export function deleteDownload(storyId: string, language: Language): void {
  const dir = storyDir(storyId, language);
  if (dir.exists) dir.delete();
  // When no language is left, remove the shared art too.
  const parent = new Directory(Paths.document, 'stories', storyId);
  if (!parent.exists) return;
  const languagesLeft = parent.list().filter((entry) => entry instanceof Directory && new File(entry, 'manifest.json').exists);
  if (languagesLeft.length === 0) parent.delete();
}

/** Every downloaded language of a story. */
export async function findDownloads(slug: string): Promise<DownloadManifest[]> {
  return (await listDownloads()).filter((d) => d.slug === slug);
}

/** Total bytes used by downloads (art + every language). */
export function totalDownloadBytes(): number {
  const base = root();
  return base.exists ? (base.size ?? 0) : 0;
}

export function deleteAllDownloads(): void {
  const base = root();
  if (base.exists) base.delete();
}

// ---- Streaming cache for upcoming narration (everyone, §7.3) ----------------------------------

const inFlight = new Map<string, Promise<string>>();

function cacheName(url: string): string {
  let h = 0;
  for (let i = 0; i < url.length; i++) h = (Math.imul(31, h) + url.charCodeAt(i)) | 0;
  return `${(h >>> 0).toString(36)}-${url.length}.m4a`;
}

/** Local URI for a narration file if it is already cached, else null (synchronous check). */
export function cachedAudio(url: string): string | null {
  if (!url.startsWith('http')) return url; // already a local file (downloaded story)
  if (inFlight.has(url)) return null; // still downloading: stream it instead
  const file = new File(Paths.cache, 'narration', cacheName(url));
  return file.exists && file.size > 0 ? file.uri : null;
}

/** Downloads a narration file into the cache (deduplicated); resolves to its local URI, or the URL on failure. */
export function cacheAudio(url: string): Promise<string> {
  const hit = cachedAudio(url);
  if (hit) return Promise.resolve(hit);
  const pending = inFlight.get(url);
  if (pending) return pending;
  const job = (async () => {
    try {
      const file = new File(Paths.cache, 'narration', cacheName(url));
      await downloadTo(url, file);
      return file.uri;
    } catch {
      return url; // stream from the network instead
    } finally {
      inFlight.delete(url);
    }
  })();
  inFlight.set(url, job);
  return job;
}

/** Clears the narration cache once per cache version (v2 drops partial files saved before the .part fix). */
export function resetNarrationCacheIfOld(version = 'v2'): void {
  const dir = new Directory(Paths.cache, 'narration');
  const marker = new File(Paths.cache, `narration-${version}.marker`);
  if (marker.exists) return;
  if (dir.exists) dir.delete();
  marker.create({ intermediates: true, overwrite: true });
}
