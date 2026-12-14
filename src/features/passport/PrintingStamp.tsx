import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '../../components/AppText';
import { playSfx } from '../../services/sound';
import { tokens } from '../../theme/tokens';
import { rubberStamp } from './stampArt';

/** Timeline of the stamping motion in ms (BACKLOG #57). Calm and smooth, no flashing. */
export const PRINT_TIMING = { start: 450, descend: 520, hover: 160, press: 150, hold: 200, lift: 520 } as const;
const CONTACT = PRINT_TIMING.start + PRINT_TIMING.descend + PRINT_TIMING.hover + PRINT_TIMING.press;

/**
 * Prints a passport stamp: a wooden rubber stamp comes down, presses onto the page (a small squash),
 * lifts away and leaves the ink print, which settles from a slight bulge. Only used when the OS
 * reduce-motion setting is off; otherwise the print is shown directly.
 */
export function PrintingStamp({ width, height, label, onDone, children }: { width: number; height: number; label: string; onDone: () => void; children: ReactNode }) {
  const toolW = width * 0.62;
  const toolH = toolW * 1.5;
  const rise = height * 1.4;
  const toolY = useSharedValue(-rise);
  const toolOpacity = useSharedValue(0);
  const squash = useSharedValue(1);
  const ink = useSharedValue(0);
  const bulge = useSharedValue(1.06);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const { start, descend, hover, press, hold, lift } = PRINT_TIMING;
    const smooth = Easing.out(Easing.cubic);
    toolOpacity.value = withDelay(start, withSequence(withTiming(1, { duration: 260 }), withDelay(descend + hover + press + hold - 260 + lift * 0.4, withTiming(0, { duration: lift * 0.6 }))));
    toolY.value = withDelay(
      start,
      withSequence(
        withTiming(-height * 0.25, { duration: descend, easing: smooth }),
        withDelay(hover, withTiming(0, { duration: press, easing: Easing.in(Easing.quad) })),
        withDelay(hold, withTiming(-rise, { duration: lift, easing: Easing.in(Easing.cubic) })),
      ),
    );
    squash.value = withDelay(CONTACT - 40, withSequence(withTiming(0.92, { duration: 90 }), withDelay(hold - 50, withTiming(1, { duration: 160 }))));
    const thunk = setTimeout(() => playSfx('stamp'), CONTACT);
    ink.value = withDelay(CONTACT - 20, withTiming(1, { duration: 120 }));
    bulge.value = withDelay(
      CONTACT,
      withTiming(1, { duration: 420, easing: smooth }, (finished) => {
        if (finished) runOnJS(setDone)(true);
      }),
    );
    return () => clearTimeout(thunk);
  }, [toolY, toolOpacity, squash, ink, bulge, height, rise]);

  useEffect(() => {
    if (done) onDone();
  }, [done, onDone]);

  const printStyle = useAnimatedStyle(() => ({ opacity: ink.value, transform: [{ scale: bulge.value }] }));
  // The pad lands slightly below the print's centre so the handle stays in view.
  const toolStyle = useAnimatedStyle(() => ({
    opacity: toolOpacity.value,
    transform: [{ translateY: toolY.value }, { scaleY: squash.value }],
  }));

  return (
    <View style={{ width, height }}>
      <Animated.View style={printStyle}>{children}</Animated.View>
      <Animated.View pointerEvents="none" style={[styles.tool, { width: toolW, height: toolH, start: (width - toolW) / 2, top: height * 0.62 - toolH }, toolStyle]}>
        <Image source={rubberStamp} style={StyleSheet.absoluteFill} contentFit="contain" accessibilityIgnoresInvertColors />
      </Animated.View>
      {done && (
        <Animated.View entering={FadeIn.duration(320)} style={styles.badge}>
          <AppText variant="caption" bold>
            ★ {label}
          </AppText>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tool: { position: 'absolute', transformOrigin: 'bottom' },
  badge: { position: 'absolute', top: -14, alignSelf: 'center', paddingHorizontal: 10, borderRadius: tokens.radius.pill, backgroundColor: tokens.color.accent, ...tokens.shadow.card },
});
