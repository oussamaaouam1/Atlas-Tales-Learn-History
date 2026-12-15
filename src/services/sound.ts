import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useSyncExternalStore } from 'react';

/**
 * App sounds (owner, BACKLOG #126): short effects and a gentle music loop on the map. Two switches in
 * Settings (Music, Sound effects), both on by default. Music never plays under narration (the reader has
 * none). Sounds: Pixabay (docs/SOUNDS.md).
 */

export type Sfx = 'tap' | 'whoosh' | 'card' | 'pageTurn' | 'chapter' | 'stamp' | 'correct' | 'wrong';

/** Pixabay sounds chosen by the owner (docs/SOUNDS.md), trimmed, levelled and mono AAC (plays on iOS and Android). */
const SFX_FILES: Record<Sfx, number> = {
  tap: require('../../assets/sounds/sfx-card.m4a') as number,
  whoosh: require('../../assets/sounds/sfx-whoosh.m4a') as number,
  card: require('../../assets/sounds/sfx-card.m4a') as number,
  pageTurn: require('../../assets/sounds/sfx-page-turn.m4a') as number,
  chapter: require('../../assets/sounds/sfx-chapter.m4a') as number,
  stamp: require('../../assets/sounds/sfx-stamp.m4a') as number,
  correct: require('../../assets/sounds/sfx-correct.m4a') as number,
  wrong: require('../../assets/sounds/sfx-wrong.m4a') as number,
};
const MUSIC_FILE = require('../../assets/sounds/music-map.m4a') as number; // "Calm Journey", The Mountain (Pixabay)

/** Soft by design (family app): effects well under the narration level, music lower still. */
export const SFX_VOLUME = 0.55;
export const MUSIC_VOLUME = 0.22;

export interface SoundSettings {
  music: boolean;
  effects: boolean;
  /** Loudness steps chosen in Settings (owner, BACKLOG #131), LEVEL_MIN..LEVEL_MAX; LEVEL_DEFAULT = the designed mix. */
  musicLevel: number;
  effectsLevel: number;
}

export const LEVEL_MIN = 1;
export const LEVEL_MAX = 10;
export const LEVEL_DEFAULT = 5;
/** The splash and back-in-time videos' own soundtracks count as effects. */
export const VIDEO_VOLUME = 0.8;
const DEFAULTS: SoundSettings = { music: true, effects: true, musicLevel: LEVEL_DEFAULT, effectsLevel: LEVEL_DEFAULT };

export function clampLevel(level: unknown): number {
  return typeof level === 'number' && Number.isFinite(level) ? Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, Math.round(level))) : LEVEL_DEFAULT;
}

/** Player volume for a base mix volume at a Settings level: the default level keeps the base, each step is a fifth of it. */
export function volumeAt(base: number, level: number): number {
  return Math.min(1, (base * clampLevel(level)) / LEVEL_DEFAULT);
}

const KEY = 'atlas.sound';
let settings: SoundSettings = DEFAULTS;
const listeners = new Set<() => void>();
let loaded = false;

/** Reads stored settings; anything missing or unreadable keeps the default (on, designed level). */
export function parseSoundSettings(raw: string | null): SoundSettings {
  try {
    const value = raw ? (JSON.parse(raw) as Partial<SoundSettings>) : {};
    return {
      music: value.music !== false,
      effects: value.effects !== false,
      musicLevel: clampLevel(value.musicLevel),
      effectsLevel: clampLevel(value.effectsLevel),
    };
  } catch {
    return DEFAULTS;
  }
}

function emit() {
  for (const l of listeners) l();
}

async function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  settings = parseSoundSettings(await AsyncStorage.getItem(KEY));
  applyVolumes();
  emit();
}

export function setSoundSettings(patch: Partial<SoundSettings>) {
  settings = { ...settings, ...patch };
  settings.musicLevel = clampLevel(settings.musicLevel);
  settings.effectsLevel = clampLevel(settings.effectsLevel);
  void AsyncStorage.setItem(KEY, JSON.stringify(settings));
  applyVolumes();
  emit();
}

type SoundControls = {
  setMusic: (on: boolean) => void;
  setEffects: (on: boolean) => void;
  setMusicLevel: (level: number) => void;
  setEffectsLevel: (level: number) => void;
  /** Volume for a video's soundtrack at the effects level (0 when effects are off). */
  videoVolume: number;
};

export function useSoundSettings(): SoundSettings & SoundControls {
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
  return {
    ...current,
    setMusic: (music) => setSoundSettings({ music }),
    setEffects: (effects) => setSoundSettings({ effects }),
    setMusicLevel: (musicLevel) => setSoundSettings({ musicLevel }),
    setEffectsLevel: (effectsLevel) => setSoundSettings({ effectsLevel }),
    videoVolume: current.effects ? volumeAt(VIDEO_VOLUME, current.effectsLevel) : 0,
  };
}

/** Pushes the current levels to the loaded players (called when a level changes). */
function applyVolumes() {
  for (const player of players.values()) player.volume = volumeAt(SFX_VOLUME, settings.effectsLevel);
  if (music) music.volume = volumeAt(MUSIC_VOLUME, settings.musicLevel);
}

const players = new Map<Sfx, AudioPlayer>();
let music: AudioPlayer | null = null;

function sfxPlayer(name: Sfx): AudioPlayer {
  let player = players.get(name);
  if (!player) {
    player = createAudioPlayer(SFX_FILES[name]);
    player.volume = volumeAt(SFX_VOLUME, settings.effectsLevel);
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
        music.volume = volumeAt(MUSIC_VOLUME, settings.musicLevel);
      }
      playWhenLoaded(music, false);
    } catch (e) {
      console.warn('[sound] music failed:', e instanceof Error ? e.message : String(e));
    }
    return () => music?.pause();
  }, [active, musicOn]);
}
