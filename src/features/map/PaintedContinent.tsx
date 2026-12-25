import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { useSession } from '../../providers/SessionProvider';
import { tokens } from '../../theme/tokens';
import { continentArt, worldTileArt, worldTileFit } from './continentArt';
import { paintTransition, parchmentOpacity } from './continentProgress';
import type { Continent } from './geography';

type Props = { continent: Continent; progress: number | undefined; world?: boolean };

/** The matching, tinted cutout washes just the land. Both layers share the same fit, including
 * Antarctica's wide world tile. Controls and pins are siblings above the paint. */
export function PaintedContinent({ continent, progress, world = false }: Props) {
  const source = world ? worldTileArt[continent] : continentArt[continent];
  const contentFit = world ? worldTileFit[continent] : 'fill';
  const { ownerKey } = useSession();
  const focused = useIsFocused();
  const still = useReducedMotion();
  const opacity = useSharedValue(parchmentOpacity(0));
  const wash = useAnimatedStyle(() => ({ opacity: opacity.value }));

  useEffect(() => {
    // A stamp usually arrives while the reader covers the map. Only the visible map may
    // consume the reveal, and both zoom levels share the same last-seen fraction.
    if (!focused || !ownerKey || progress === undefined) return;
    const key = `atlas.map.paint.${ownerKey}.${continent}`;
    let cancelled = false;
    async function paint(current: number) {
      const saved = await AsyncStorage.getItem(key).catch(() => null);
      if (cancelled) return;
      const { from, to } = paintTransition(saved, current, still);
      opacity.value = from;
      if (from !== to) {
        opacity.value = withDelay(250, withTiming(to, { duration: 950, easing: Easing.inOut(Easing.sin) }));
      }
      // Storage is only a hint for animation. Passport progress remains authoritative.
      if (saved !== String(current)) await AsyncStorage.setItem(key, String(current)).catch(() => {});
    }
    void paint(progress);
    return () => { cancelled = true; };
  }, [continent, focused, opacity, ownerKey, progress, still]);

  return (
    <>
      <Image source={source} contentFit={contentFit} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, wash]}>
        <Image source={source} contentFit={contentFit} tintColor={tokens.color.land} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
      </Animated.View>
    </>
  );
}
