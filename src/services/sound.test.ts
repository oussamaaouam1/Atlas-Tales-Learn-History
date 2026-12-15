import { clampLevel, LEVEL_DEFAULT, LEVEL_MAX, LEVEL_MIN, parseSoundSettings, volumeAt } from './sound';

jest.mock('expo-audio', () => ({ createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn() }));

describe('sound settings', () => {
  test('music and effects are on by default', () => {
    expect(parseSoundSettings(null)).toMatchObject({ music: true, effects: true });
  });
  test('keeps what the family switched off', () => {
    expect(parseSoundSettings('{"music":false,"effects":true}')).toMatchObject({ music: false, effects: true });
    expect(parseSoundSettings('{"effects":false}')).toMatchObject({ music: true, effects: false });
  });
  test('unreadable storage falls back to on', () => {
    expect(parseSoundSettings('not json')).toMatchObject({ music: true, effects: true });
  });
});

describe('sound levels', () => {
  test('old saved settings get the designed level', () => {
    expect(parseSoundSettings('{"music":false,"effects":true}')).toEqual({ music: false, effects: true, musicLevel: LEVEL_DEFAULT, effectsLevel: LEVEL_DEFAULT });
  });
  test('levels are kept, rounded and clamped', () => {
    expect(parseSoundSettings('{"musicLevel":8,"effectsLevel":2}')).toMatchObject({ musicLevel: 8, effectsLevel: 2 });
    expect(parseSoundSettings('{"musicLevel":99,"effectsLevel":-3}')).toMatchObject({ musicLevel: LEVEL_MAX, effectsLevel: LEVEL_MIN });
    expect(clampLevel(3.6)).toBe(4);
    expect(clampLevel('loud')).toBe(LEVEL_DEFAULT);
  });
  test('the default level keeps the designed mix; louder and quieter scale it, never above 1', () => {
    expect(volumeAt(0.22, LEVEL_DEFAULT)).toBeCloseTo(0.22);
    expect(volumeAt(0.22, LEVEL_MAX)).toBeCloseTo(0.44);
    expect(volumeAt(0.22, LEVEL_MIN)).toBeCloseTo(0.044);
    expect(volumeAt(0.55, LEVEL_MAX)).toBe(1);
  });
});
