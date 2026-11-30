import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { Continent } from '../features/map/geography';

export type RootStackParamList = {
  Splash: { next: 'Age' | 'Map'; icon: number };
  Age: undefined;
  Language: { onboarding: boolean };
  Map: undefined;
  Continent: { continent: Continent };
  StoryCard: { slug: string };
  Reader: { slug: string };
  End: { slug: string };
  /** justEarned: slug of a stamp to print with the stamping animation (from the end screen). */
  Passport: { justEarned?: string } | undefined;
  Settings: undefined;
  Paywall: undefined;
};

export type RootScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, T>;
