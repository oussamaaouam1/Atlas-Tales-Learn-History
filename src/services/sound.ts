import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useSyncExternalStore } from 'react';

/**
 * App sounds (owner, BACKLOG #126): short effects and a gentle music loop on the map. Two switches in
 * Settings (Music, Sound effects), both on by default. Music never plays under narration (the reader has
 * none), and the map follows the phone's silent switch on iOS. The files are placeholders
 * (assets/sounds/placeholder-*) until the owner picks royalty-free sounds.
 */

export type Sfx = 'open' | 'tap' | 'whoosh' | 'card' | 'pageTurn' | 'chapter' | 'stamp' | 'correct' | 'wrong' | 'sparkle';

const SFX_FILES: Record<Sfx, number> = {
  open: require('../../assets/sounds/placeholder-sfx-open.m4a') as number,
  tap: require('../../assets/sounds/placeholder-sfx-tap.m4a') as number,
  whoosh: require('../../assets/sounds/placeholder-sfx-whoosh.m4a') as number,
  card: require('../../assets/sounds/placeholder-sfx-card.m4a') as number,
  pageTurn: require('../../assets/sounds/placeholder-sfx-page-turn.m4a') as number,
  chapter: require('../../assets/sounds/placeholder-sfx-chapter.m4a') as number,
  stamp: require('../../assets/sounds/placeholder-sfx-stamp.m4a') as number,
  correct: require('../../assets/sounds/placeholder-sfx-correct.m4a') as number,
  wrong: require('../../assets/sounds/placeholder-sfx-wrong.m4a') as number,
  sparkle: require('../../assets/sounds/placeholder-sfx-sparkle.m4a') as number,
};
const MUSIC_FILE = require('../../assets/sounds/placeholder-music-map.m4a') as number;

/** Soft by design (family app): effects well under the narration level, music lower still. */
export const SFX_VOLUME = 0.55;
export const MUSIC_VOLUME = 0.22;

export interface SoundSettings {
  music: boolean;
  effects: boolean;
}

const KEY = 'atlas.sound';
let settings: SoundSettings = { music: true, effects: true };
const listeners = new Set<() => void>();
let loaded = false;

/** Reads stored switches; anything missing or unreadable keeps the default (on). */
export function parseSoundSettings(raw: string | null): SoundSettings {
  try {
    const value = raw ? (JSON.parse(raw) as Partial<SoundSettings>) : {};
    return { music: value.music !== false, effects: value.effects !== false };
  } catch {
    return { music: true, effects: true };
  }
}

function emit() {
  for (const l of listeners) l();
}

async function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  settings = parseSoundSettings(await AsyncStorage.getItem(KEY));
  emit();
}

export function setSoundSettings(patch: Partial<SoundSettings>) {
  settings = { ...settings, ...patch };
  void AsyncStorage.setItem(KEY, JSON.stringify(settings));
  emit();
}

export function useSoundSettings(): SoundSettings & { setMusic: (on: boolean) => void; setEffects: (on: boolean) => void } {
  useEffect(() => {
    void ensureLoaded();
  }, []);
  const current = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => settings,
  );
  return { ...current, setMusic: (music) => setSoundSettings({ music }), setEffects: (effects) => setSoundSettings({ effects }) };
}

const players = new Map<Sfx, AudioPlayer>();

/** Plays a short effect if effects are on. Never throws (a missing sound must not break a tap). */
export function playSfx(name: Sfx) {
  void ensureLoaded();
  if (!settings.effects) return;
  try {
    let player = players.get(name);
    if (!player) {
      player = createAudioPlayer(SFX_FILES[name]);
      player.volume = SFX_VOLUME;
      players.set(name, player);
    }
    void player.seekTo(0);
    player.play();
  } catch (e) {
    console.warn('[sound] effect failed:', name, e instanceof Error ? e.message : String(e));
  }
}

let music: AudioPlayer | null = null;

/**
 * Background music while `active` (the map screens are focused) and the Music switch is on. Uses the
 * ambient audio mode so the iOS silent switch mutes it; the reader switches back for narration.
 */
export function useBackgroundMusic(active: boolean) {
  const { music: musicOn } = useSoundSettings();
  useEffect(() => {
    if (!active || !musicOn) {
      music?.pause();
      return;
    }
    try {
      void setAudioModeAsync({ playsInSilentMode: false });
      if (!music) {
        music = createAudioPlayer(MUSIC_FILE);
        music.loop = true;
        music.volume = MUSIC_VOLUME;
      }
      music.play();
    } catch (e) {
      console.warn('[sound] music failed:', e instanceof Error ? e.message : String(e));
    }
    return () => music?.pause();
  }, [active, musicOn]);
}
