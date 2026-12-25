import AsyncStorage from '@react-native-async-storage/async-storage';
import { render } from '@testing-library/react-native';
import { useIsFocused } from '@react-navigation/native';
import { useReducedMotion, withTiming } from 'react-native-reanimated';

import { PaintedContinent } from './PaintedContinent';

jest.mock('@react-navigation/native', () => ({ useIsFocused: jest.fn() }));
jest.mock('../../providers/SessionProvider', () => ({ useSession: () => ({ ownerKey: 'test' }) }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: require('react-native').View },
  useReducedMotion: jest.fn(),
  useSharedValue: jest.fn((value: number) => ({ value })),
  useAnimatedStyle: jest.fn(),
  withTiming: jest.fn(),
  withDelay: jest.fn(),
  Easing: { inOut: jest.fn() },
}));

test('only the visible map claims a new stamp, once across zoom levels and remounts', async () => {
  jest.mocked(useIsFocused).mockReturnValue(true);
  jest.mocked(useReducedMotion).mockReturnValue(false);
  const key = 'atlas.map.paint.test.africa';
  const tile = (progress?: number) => <PaintedContinent world continent="africa" progress={progress} />;
  const view = await render(tile());
  expect(await AsyncStorage.getItem(key)).toBeNull();
  await view.rerender(tile(0));
  expect(await AsyncStorage.getItem(key)).toBe('0');

  jest.mocked(useIsFocused).mockReturnValue(false);
  await view.rerender(tile(0.5));
  expect(await AsyncStorage.getItem(key)).toBe('0');
  expect(withTiming).not.toHaveBeenCalled();
  jest.mocked(useIsFocused).mockReturnValue(true);
  await view.rerender(tile(0.5));
  expect(await AsyncStorage.getItem(key)).toBe('0.5');
  expect(withTiming).toHaveBeenCalledTimes(1);

  await view.unmount();
  const zoom = await render(<PaintedContinent continent="africa" progress={0.5} />);
  expect(withTiming).toHaveBeenCalledTimes(1);
  jest.mocked(useReducedMotion).mockReturnValue(true);
  await zoom.rerender(<PaintedContinent continent="africa" progress={1} />);
  expect(await AsyncStorage.getItem(key)).toBe('1');
  expect(withTiming).toHaveBeenCalledTimes(1);
});
