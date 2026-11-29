import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AgeBand } from '../features/onboarding/ageBand';
import { isLanguage, type Language } from '../i18n/languages';

const KEYS = {
  language: 'atlas.language',
  onboardingComplete: 'atlas.onboardingComplete',
  ageBand: 'atlas.ageBand',
  rtlSyncAttempt: 'atlas.rtlSyncAttempt',
  splashIcon: 'atlas.splashIcon',
} as const;

const AGE_BANDS: readonly AgeBand[] = ['child', 'teen', 'adult', 'unknown'];

export interface StoredPreferences {
  language: Language | null;
  onboardingComplete: boolean;
  ageBand: AgeBand | null;
}

export async function loadPreferences(): Promise<StoredPreferences> {
  const entries = await AsyncStorage.multiGet([KEYS.language, KEYS.onboardingComplete, KEYS.ageBand]);
  const map = new Map(entries);
  const language = map.get(KEYS.language);
  const ageBand = map.get(KEYS.ageBand);
  return {
    language: isLanguage(language) ? language : null,
    onboardingComplete: map.get(KEYS.onboardingComplete) === 'true',
    ageBand: AGE_BANDS.find((band) => band === ageBand) ?? null,
  };
}

export const saveLanguage = (language: Language) => AsyncStorage.setItem(KEYS.language, language);
export const saveOnboardingComplete = () => AsyncStorage.setItem(KEYS.onboardingComplete, 'true');
export const saveAgeBand = (ageBand: AgeBand) => AsyncStorage.setItem(KEYS.ageBand, ageBand);

/** Guards against reload loops: remembers which direction we last tried to force at startup. */
export const loadRtlSyncAttempt = () => AsyncStorage.getItem(KEYS.rtlSyncAttempt);
export const saveRtlSyncAttempt = (value: string) => AsyncStorage.setItem(KEYS.rtlSyncAttempt, value);

/** Next index in a rotation of count items (0 when nothing valid is stored). */
export function nextRotation(stored: string | null, count: number): number {
  const previous = Number.parseInt(stored ?? '', 10);
  return Number.isInteger(previous) && previous >= 0 ? (previous + 1) % count : 0;
}

/** Picks this launch's splash icon and remembers it, so each launch shows the next one. */
export async function takeSplashIconIndex(count: number): Promise<number> {
  const index = nextRotation(await AsyncStorage.getItem(KEYS.splashIcon), count);
  await AsyncStorage.setItem(KEYS.splashIcon, String(index));
  return index;
}

/** Player settings remembered between stories (owner, BACKLOG #41). */
export interface ReaderPrefs {
  textScale?: 'small' | 'medium' | 'large';
  showText?: boolean;
  storyLanguage?: Language;
}
const READER_KEY = 'atlas.readerPrefs';

export async function loadReaderPrefs(): Promise<ReaderPrefs> {
  try {
    const raw = await AsyncStorage.getItem(READER_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    const scale = parsed.textScale;
    return {
      textScale: scale === 'small' || scale === 'medium' || scale === 'large' ? scale : undefined,
      showText: typeof parsed.showText === 'boolean' ? parsed.showText : undefined,
      storyLanguage: isLanguage(parsed.storyLanguage) ? parsed.storyLanguage : undefined,
    };
  } catch {
    return {};
  }
}

export async function saveReaderPrefs(prefs: ReaderPrefs): Promise<void> {
  const current = await loadReaderPrefs();
  await AsyncStorage.setItem(READER_KEY, JSON.stringify({ ...current, ...prefs }));
}

/** Last page per story on this phone, so resume also works offline (§7.3). */
const PAGES_KEY = 'atlas.lastPages';
export async function loadLocalPage(slug: string): Promise<number | null> {
  try {
    const map = JSON.parse((await AsyncStorage.getItem(PAGES_KEY)) ?? '{}') as Record<string, unknown>;
    const page = map[slug];
    return typeof page === 'number' && Number.isInteger(page) && page > 0 ? page : null;
  } catch {
    return null;
  }
}
export async function saveLocalPage(slug: string, page: number | null): Promise<void> {
  const map = JSON.parse((await AsyncStorage.getItem(PAGES_KEY)) ?? '{}') as Record<string, number>;
  if (page === null) delete map[slug];
  else map[slug] = page;
  await AsyncStorage.setItem(PAGES_KEY, JSON.stringify(map));
}
