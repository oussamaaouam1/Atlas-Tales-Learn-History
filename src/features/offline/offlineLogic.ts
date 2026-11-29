/**
 * Pure offline logic (BUILD_GUIDE §7.3), kept free of React and the file system so it can be tested.
 */
import type { Language } from '../../i18n/languages';

/** Pages to have ready around the reader: the current page and the next `ahead` (streaming prefetch). */
export function prefetchPages(page: number, pageCount: number, ahead = 3): number[] {
  const pages: number[] = [];
  for (let p = page; p <= Math.min(pageCount, page + ahead); p++) pages.push(p);
  return pages;
}

/** Download order (sliding window): pages from the reader's position to the end first, then the earlier ones. */
export function downloadOrder(pageCount: number, fromPage = 1): number[] {
  const start = Math.max(1, Math.min(pageCount, fromPage));
  const order: number[] = [];
  for (let p = start; p <= pageCount; p++) order.push(p);
  for (let p = start - 1; p >= 1; p--) order.push(p);
  return order;
}

export function progressFraction(done: number, total: number): number {
  return total <= 0 ? 0 : Math.max(0, Math.min(1, done / total));
}

/** Human file size, e.g. 12.3 MB (locale digits). */
export function formatBytes(bytes: number, locale = 'en'): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = unit >= 2 ? 1 : 0;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value)} ${units[unit]}`;
}

/** If Pro has ended, offline copies are removed on the next launch; streaming keeps working (§7.3). */
export function shouldPurgeDownloads(isPro: boolean, downloadCount: number): boolean {
  return !isPro && downloadCount > 0;
}

/** Minimal shape of the story data the reader needs (matches stories.getStory). */
export interface ReaderStoryData {
  story: { _id: string; slug: string; coverImageUrl: string } & Record<string, unknown>;
  pages: ({ page: number; audio: Record<Language, { url: string; durationSec: number }> } & Record<string, unknown>)[];
  images: ({ page: number; order: number; url: string } & Record<string, unknown>)[];
}

/** Local file name for each image: 1..N in story order (same numbering as the R2 layout). */
export function imageFileNames<T extends { page: number; order: number }>(images: readonly T[]): Map<T, string> {
  const ordered = [...images].sort((a, b) => a.page - b.page || a.order - b.order);
  return new Map(ordered.map((image, i) => [image, `images/${i + 1}.webp`]));
}

/**
 * The story with web addresses replaced by local files for one language: cover, every image, and that
 * language's narration. Other languages keep their web addresses (they stream if the user switches).
 */
export function localizeStory<T extends ReaderStoryData>(data: T, language: Language, uri: (relativePath: string) => string): T {
  const names = imageFileNames(data.images);
  return {
    ...data,
    story: { ...data.story, coverImageUrl: uri('cover.webp') },
    images: data.images.map((image) => ({ ...image, url: uri(names.get(image)!) })),
    pages: data.pages.map((page) => ({
      ...page,
      audio: { ...page.audio, [language]: { ...page.audio[language], url: uri(`audio/${page.page}.m4a`) } },
    })),
  };
}

/** Rough narration download size for a language (AAC mono ~80 kbit/s ≈ 10 KB per second). */
export function estimateNarrationBytes(durationsSec: readonly number[]): number {
  return Math.round(durationsSec.reduce((sum, d) => sum + Math.max(0, d), 0) * 10_000);
}
