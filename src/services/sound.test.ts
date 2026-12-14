import { parseSoundSettings } from './sound';

jest.mock('expo-audio', () => ({ createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn() }));

describe('sound settings', () => {
  test('music and effects are on by default', () => {
    expect(parseSoundSettings(null)).toEqual({ music: true, effects: true });
  });
  test('keeps what the family switched off', () => {
    expect(parseSoundSettings('{"music":false,"effects":true}')).toEqual({ music: false, effects: true });
    expect(parseSoundSettings('{"effects":false}')).toEqual({ music: true, effects: false });
  });
  test('unreadable storage falls back to on', () => {
    expect(parseSoundSettings('not json')).toEqual({ music: true, effects: true });
  });
});
