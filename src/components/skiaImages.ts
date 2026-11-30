import { Skia, type SkImage } from '@shopify/react-native-skia';

/**
 * Story art decoded for the page curl (BACKLOG #75). Loaded straight from the image file or URL
 * (works offline for downloaded stories) rather than photographed from the screen. A few recent
 * images stay decoded so the current page is ready before the reader turns it.
 */
const KEEP = 4;
const cache = new Map<string, Promise<SkImage | null>>();

export function loadSkImage(uri: string): Promise<SkImage | null> {
  const hit = cache.get(uri);
  if (hit) {
    cache.delete(uri);
    cache.set(uri, hit); // most recently used last
    return hit;
  }
  const loading = Skia.Data.fromURI(uri)
    .then((data) => Skia.Image.MakeImageFromEncoded(data))
    .catch((e: unknown) => {
      console.warn('[pageTurn] could not load art:', e instanceof Error ? e.message : String(e));
      cache.delete(uri);
      return null;
    });
  cache.set(uri, loading);
  while (cache.size > KEEP) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  return loading;
}
