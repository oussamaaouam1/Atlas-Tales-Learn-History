/**
 * PLACEHOLDER Pro entitlement until Phase 7 (RevenueCat + server check, owner decision: monetization last).
 * Development builds get a switch in Settings to test Pro features (downloads); release builds are never Pro.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

const KEY = 'atlas.devPro';
let current = false;
let loaded = false;
const listeners = new Set<(value: boolean) => void>();

export async function loadIsPro(): Promise<boolean> {
  if (!__DEV__) return false;
  if (!loaded) {
    current = (await AsyncStorage.getItem(KEY)) === 'true';
    loaded = true;
  }
  return current;
}

export async function setDevPro(value: boolean): Promise<void> {
  if (!__DEV__) return;
  current = value;
  loaded = true;
  await AsyncStorage.setItem(KEY, value ? 'true' : 'false');
  listeners.forEach((listener) => listener(value));
}

export function useIsPro(): boolean {
  const [value, setValue] = useState(current);
  useEffect(() => {
    let alive = true;
    void loadIsPro().then((v) => alive && setValue(v));
    listeners.add(setValue);
    return () => {
      alive = false;
      listeners.delete(setValue);
    };
  }, []);
  return value;
}
