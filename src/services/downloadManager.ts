/**
 * App-wide download jobs (§7.3 "background chunks"): a download keeps running when the story card closes,
 * and any screen can show its progress.
 */
import { useEffect, useState } from 'react';

import type { ReaderStoryData } from '../features/offline/offlineLogic';
import type { Language } from '../i18n/languages';
import { downloadStory, findDownload } from './offline';

export type DownloadState = { state: 'idle' | 'downloading' | 'done' | 'error'; percent: number };

const jobs = new Map<string, DownloadState>();
const listeners = new Map<string, Set<(state: DownloadState) => void>>();
const keyOf = (slug: string, language: Language) => `${slug}:${language}`;

function publish(key: string, state: DownloadState) {
  jobs.set(key, state);
  listeners.get(key)?.forEach((listener) => listener(state));
}

export function startDownload(data: ReaderStoryData, language: Language, fromPage = 1): void {
  const key = keyOf(data.story.slug, language);
  const current = jobs.get(key);
  if (current?.state === 'downloading' || current?.state === 'done') return;
  publish(key, { state: 'downloading', percent: 0 });
  downloadStory(data, language, {
    fromPage,
    onProgress: (done, total) => publish(key, { state: 'downloading', percent: Math.round((done / Math.max(1, total)) * 100) }),
  })
    .then((manifest) => publish(key, manifest ? { state: 'done', percent: 100 } : { state: 'idle', percent: 0 }))
    .catch(() => publish(key, { state: 'error', percent: 0 }));
}

/** Forget a finished/failed job (after deleting a download). */
export function resetDownload(slug: string, language: Language): void {
  publish(keyOf(slug, language), { state: 'idle', percent: 0 });
}

/** Live download state for a story in a language (also detects copies saved in earlier sessions). */
export function useDownloadState(slug: string, language: Language): DownloadState {
  const key = keyOf(slug, language);
  const [state, setState] = useState<DownloadState>(jobs.get(key) ?? { state: 'idle', percent: 0 });
  useEffect(() => {
    let alive = true;
    const set = listeners.get(key) ?? new Set();
    set.add(setState);
    listeners.set(key, set);
    setState(jobs.get(key) ?? { state: 'idle', percent: 0 });
    if (!jobs.has(key)) {
      void findDownload(slug, language).then((d) => {
        if (alive && d && d.language === language && !jobs.has(key)) publish(key, { state: 'done', percent: 100 });
      });
    }
    return () => {
      alive = false;
      set.delete(setState);
    };
  }, [key, slug, language]);
  return state;
}
