import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useSyncExternalStore } from 'react';

/**
 * App sounds (owner, BACKLOG #126): short effects and a gentle music loop on the map. Two switches in
 * Settings (Music, Sound effects), both on by default. Music never plays under narration (the reader has
 * none). The files are placeholders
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

function sfxPlayer(name: Sfx): AudioPlayer {
  let player = players.get(name);
  if (!player) {
    player = createAudioPlayer(SFX_FILES[name]);
    player.volume = SFX_VOLUME;
    // Rewind as soon as an effect ends: Android leaves a finished player parked at its end, where a later
    // play() is silent (the first flip was heard, the next ones not).
    const rewind = player;
    rewind.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) {
        rewind.pause();
        void rewind.seekTo(0);
      }
    });
    players.set(name, player);
  }
  return player;
}

/**
 * Called once at app start: one audio mode for the whole app (sounds play even with the iOS silent switch,
 * like the narration; the Settings switches turn them off), the stored switches, and every effect loaded
 * ahead so the first tap is heard (a sound played before it has loaded is dropped on Android).
 */
export function prepareSounds() {
  void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
  void ensureLoaded();
  try {
    for (const name of Object.keys(SFX_FILES) as Sfx[]) sfxPlayer(name);
  } catch (e) {
    console.warn('[sound] preload failed:', e instanceof Error ? e.message : String(e));
  }
}

/** fromStart: effects restart from the top; the map music resumes where it paused. */
function playWhenLoaded(player: AudioPlayer, fromStart = true) {
  const start = () => {
    if (!fromStart) return player.play();
    // Tapped again while still playing (quick page flips): restart it from the top.
    if (player.playing) void player.seekTo(0);
    else if (player.currentTime > 0.05) void player.seekTo(0).then(() => player.play());
    else player.play();
  };
  if (player.isLoaded) return start();
  const sub = player.addListener('playbackStatusUpdate', (status) => {
    if (!status.isLoaded) return;
    sub.remove();
    start();
  });
}

/** Plays a short effect if effects are on. Never throws (a missing sound must not break a tap). */
export function playSfx(name: Sfx) {
  void ensureLoaded();
  if (!settings.effects) return;
  if (__DEV__) console.log('[sound] effect:', name);
  try {
    playWhenLoaded(sfxPlayer(name));
  } catch (e) {
    console.warn('[sound] effect failed:', name, e instanceof Error ? e.message : String(e));
  }
}

let music: AudioPlayer | null = null;

/**
 * Background music while `active` (the map screens are focused) and the Music switch is on.
 */
export function useBackgroundMusic(active: boolean) {
  const { music: musicOn } = useSoundSettings();
  useEffect(() => {
    if (!active || !musicOn) {
      music?.pause();
      return;
    }
    try {
      if (!music) {
        music = createAudioPlayer(MUSIC_FILE);
        music.loop = true;
        music.volume = MUSIC_VOLUME;
      }
      playWhenLoaded(music, false);
    } catch (e) {
      console.warn('[sound] music failed:', e instanceof Error ? e.message : String(e));
    }
    return () => music?.pause();
  }, [active, musicOn]);
}
