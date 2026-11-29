import { downloadOrder, formatBytes, imageFileNames, localizeStory, prefetchPages, progressFraction, shouldPurgeDownloads, type ReaderStoryData } from './offlineLogic';

describe('streaming prefetch', () => {
  test('the current page and the next three', () => {
    expect(prefetchPages(1, 18)).toEqual([1, 2, 3, 4]);
    expect(prefetchPages(17, 18)).toEqual([17, 18]);
  });
});

describe('download order (sliding window)', () => {
  test('starts at the reader’s position, then fills in the earlier pages', () => {
    expect(downloadOrder(6, 4)).toEqual([4, 5, 6, 3, 2, 1]);
    expect(downloadOrder(3)).toEqual([1, 2, 3]);
    expect(downloadOrder(3, 99)).toEqual([3, 2, 1]);
  });
});

describe('progress, sizes and Pro expiry', () => {
  test('progress is a 0–1 fraction', () => {
    expect(progressFraction(5, 20)).toBe(0.25);
    expect(progressFraction(0, 0)).toBe(0);
    expect(progressFraction(30, 20)).toBe(1);
  });

  test('sizes read naturally', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(12.34 * 1024 * 1024)).toBe('12.3 MB');
  });

  test('downloads are removed only when Pro has ended and something is downloaded', () => {
    expect(shouldPurgeDownloads(false, 2)).toBe(true);
    expect(shouldPurgeDownloads(true, 2)).toBe(false);
    expect(shouldPurgeDownloads(false, 0)).toBe(false);
  });
});

describe('local-first story data', () => {
  const audio = (lang: string, page: number) => ({ url: `https://cdn/audio/${lang}/${page}.m4a`, durationSec: 10 });
  const data: ReaderStoryData = {
    story: { _id: 's1', slug: 'test', coverImageUrl: 'https://cdn/cover.webp' },
    pages: [1, 2].map((page) => ({ page, audio: { ar: audio('AR', page), fr: audio('FR', page), es: audio('ES', page), en: audio('EN', page) } })),
    images: [
      { page: 2, order: 1, url: 'https://cdn/b' },
      { page: 1, order: 1, url: 'https://cdn/a' },
    ],
  };

  test('images are numbered in story order', () => {
    expect([...imageFileNames(data.images).values()].sort()).toEqual(['images/1.webp', 'images/2.webp']);
    expect(imageFileNames(data.images).get(data.images[1]!)).toBe('images/1.webp');
  });

  test('cover, images and the downloaded language point to local files; other languages still stream', () => {
    const local = localizeStory(data, 'fr', (p) => `file:///stories/s1/fr/${p}`);
    expect(local.story.coverImageUrl).toBe('file:///stories/s1/fr/cover.webp');
    expect(local.images.find((i) => i.page === 1)!.url).toBe('file:///stories/s1/fr/images/1.webp');
    expect(local.pages[1]!.audio.fr.url).toBe('file:///stories/s1/fr/audio/2.m4a');
    expect(local.pages[1]!.audio.en.url).toBe('https://cdn/audio/EN/2.m4a');
    expect(local.pages[1]!.audio.fr.durationSec).toBe(10);
  });
});

import { estimateNarrationBytes } from './offlineLogic';

test('extra language size is estimated from its narration length', () => {
  expect(estimateNarrationBytes([20, 20])).toBe(400_000);
  expect(estimateNarrationBytes([])).toBe(0);
});
