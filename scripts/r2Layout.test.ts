import { describe, expect, test } from 'vitest';

import { imageNumbers, r2Key, staleKeys, versionedUrl } from './r2Layout';

const story = {
  images: [
    { id: 'img-02', page: 2, order: 1 },
    { id: 'detail-01', page: 1, order: 2 },
    { id: 'img-01', page: 1, order: 1 },
  ],
} as Parameters<typeof imageNumbers>[0];

describe('R2 story layout', () => {
  test('images are numbered 1..N in story order', () => {
    expect(imageNumbers(story)).toEqual({ 'img-01': 1, 'detail-01': 2, 'img-02': 3 });
  });

  test('cover, numbered images and audio per language folder', () => {
    const n = imageNumbers(story);
    expect(r2Key('test-x', 'cover.webp', n)).toBe('stories/test-x/cover.webp');
    expect(r2Key('test-x', 'images/detail-01.webp', n)).toBe('stories/test-x/images/2.webp');
    expect(r2Key('test-x', 'audio/ar/7.m4a', n)).toBe('stories/test-x/audio/AR/7.m4a');
    expect(r2Key('test-x', 'audio/en/18.m4a', n)).toBe('stories/test-x/audio/EN/18.m4a');
    expect(() => r2Key('test-x', 'images/missing.webp', n)).toThrow(/Unknown image/);
    expect(() => r2Key('test-x', 'notes.txt', n)).toThrow(/Unexpected/);
  });

  test('URLs carry a short content version for cache busting', () => {
    expect(versionedUrl('https://cdn.example.com/', 'stories/s/cover.webp', 'abcdef1234567890')).toBe(
      'https://cdn.example.com/stories/s/cover.webp?v=abcdef123456',
    );
  });

  test('only this story’s old objects are removed', () => {
    const current = new Set(['stories/s/cover.webp', 'stories/s/images/1.webp']);
    const existing = ['stories/s/cover.webp', 'stories/s/images/1.webp', 'stories/s/3fa9c0/cover.webp', 'stories/other/cover.webp'];
    expect(staleKeys(existing, current, 's')).toEqual(['stories/s/3fa9c0/cover.webp']);
  });
});
