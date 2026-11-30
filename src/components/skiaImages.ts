import { Skia, type SkImage } from '@shopify/react-native-skia';
import { Image } from 'expo-image';

/**
 * Story art decoded for the page curl (BACKLOG #75). Loaded straight from the image file or URL
 * (works offline for downloaded stories) rather than photographed from the screen. A few recent
 * images stay decoded so the current page is ready before the reader turns it.
 */
// Current, next and previous pages' art (about 6 MB each decoded), plus a little slack.
const KEEP = 6;

/** The reader already caches upcoming art on disk (expo-image); read that file instead of downloading again. */
async function localSource(uri: string): Promise<string> {
  if (!uri.startsWith('http')) return uri;
  try {
    const path = await Image.getCachePathAsync(uri);
    if (path) return path.startsWith('file://') ? path : `file://${path}`;
  } catch {
    // fall back to the network
  }
  return uri;
}
const cache = new Map<string, Promise<SkImage | null>>();

export function loadSkImage(uri: string): Promise<SkImage | null> {
  const hit = cache.get(uri);
  if (hit) {
    cache.delete(uri);
    cache.set(uri, hit); // most recently used last
    return hit;
  }
  const loading = localSource(uri)
    .then((source) => Skia.Data.fromURI(source))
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
