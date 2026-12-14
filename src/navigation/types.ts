import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { Continent } from '../features/map/geography';
import type { Language } from '../i18n/languages';

export type RootStackParamList = {
  Splash: { next: 'Age' | 'Map'; icon: number };
  Age: undefined;
  Language: { onboarding: boolean };
  Map: undefined;
  Continent: { continent: Continent };
  StoryCard: { slug: string };
  Reader: { slug: string };
  TimeTravel: { slug: string; year: number };
  /** language: the story language the reader used; the end screen (quiz, fun fact) speaks it. */
  End: { slug: string; language?: Language };
  /** justEarned: slug of a stamp to print with the stamping animation (from the end screen). */
  Passport: { justEarned?: string } | undefined;
  Settings: undefined;
  Paywall: undefined;
};

export type RootScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, T>;
