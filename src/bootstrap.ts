import { getLocales } from 'expo-localization';
import { I18nManager } from 'react-native';

import type { AgeBand } from './features/onboarding/ageBand';
import { isRTL, pickDeviceLanguage, type Language } from './i18n/languages';
import { applyLayoutDirection } from './providers/LanguageProvider';
import { SPLASH_ICON_COUNT } from './features/onboarding/onboardingArt';
import { loadPreferences, loadRtlSyncAttempt, saveRtlSyncAttempt, takeSplashIconIndex } from './services/preferences';
import { reloadApp } from './services/reload';
import { deleteAllDownloads, listDownloads, resetNarrationCacheIfOld } from './services/offline';
import { loadIsPro } from './services/pro';
import { shouldPurgeDownloads } from './features/offline/offlineLogic';

export interface BootState {
  language: Language;
  onboardingComplete: boolean;
  /** Which guide icon the splash shows this launch (alternates each launch). */
  splashIcon: number;
  ageBand: AgeBand | null;
}

/**
 * Loads saved preferences and makes sure the native layout direction matches the language.
 * Returns null when the app is about to restart to apply the direction.
 */
export async function bootstrap(): Promise<BootState | null> {
  const prefs = await loadPreferences();
  const language = prefs.language ?? pickDeviceLanguage(getLocales().map((l) => l.languageCode));

  if (isRTL(language) !== I18nManager.isRTL) {
    // Try once per target direction; never loop if the platform refuses (e.g. a host app overriding RTL).
    const target = isRTL(language) ? 'rtl' : 'ltr';
    // Versioned (":v2") so that a config fix such as extra.supportsRTL gets one fresh attempt.
    if ((await loadRtlSyncAttempt()) !== `${target}:v2`) {
      await saveRtlSyncAttempt(`${target}:v2`);
      applyLayoutDirection(language);
      await reloadApp();
      return null;
    }
    console.warn(`[bootstrap] Layout direction could not be switched to ${target}.`);
  }

  // If Pro has ended, offline copies are removed on this launch; streaming keeps working (§7.3).
  try {
    resetNarrationCacheIfOld();
    const isPro = await loadIsPro();
    if (shouldPurgeDownloads(isPro, (await listDownloads()).length)) deleteAllDownloads();
  } catch {
    // Never block the app start on storage housekeeping.
  }

  const splashIcon = await takeSplashIconIndex(SPLASH_ICON_COUNT);
  return { language, onboardingComplete: prefs.onboardingComplete, ageBand: prefs.ageBand, splashIcon };
}
