import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion, ZoomIn } from 'react-native-reanimated';

import { AppText } from '../../components/AppText';
import { tokens } from '../../theme/tokens';
import type { PinRing } from './mapHighlights';

/** Ring colour per pin state (BACKLOG #160): gold = new, green = finished, purple = early access, blue = reading. */
export const RING_COLOR: Record<PinRing, string> = {
  reading: tokens.color.primary,
  new: tokens.color.accent,
  completed: tokens.color.success,
  early: tokens.color.pro,
  plain: tokens.color.surface,
};
const GLYPH: Partial<Record<PinRing, string>> = { reading: '▶', new: '★', completed: '✓', early: '◆' };

type Props = {
  /** The tip of the pin sits on the place. */
  x: number;
  y: number;
  size: number;
  /** Put the cover below its tip when there is no space above the place. */
  below?: boolean;
  coverUrl: string;
  ring: PinRing;
  /** Spoken name (story title). */
  title: string;
  /** Optional caption under the pin (place name). */
  caption?: string;
  /** Number shown instead of a state glyph when several stories share this spot. */
  count?: number;
  delay?: number;
  onPress: () => void;
};

/**
 * A round cut of the story's own cover on a pin (owner, BACKLOG #160): children recognise the picture
 * before they can read the title. UI is code; the cover is the only artwork (BUILD_GUIDE §19).
 */
export function CoverPin({ x, y, size, below = false, coverUrl, ring, title, caption, count, delay = 0, onPress }: Props) {
  const still = useReducedMotion();
  const border = Math.max(3, Math.round(size * 0.09));
  const glyph = count && count > 1 ? String(count) : GLYPH[ring];
  const height = size + 8;
  return (
    <Animated.View
      entering={still ? undefined : ZoomIn.delay(300 + delay).springify().damping(10)}
      style={[styles.abs, { start: x - size / 2, top: below ? y : y - height, width: size, height }]}
    >
      <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} hitSlop={8} style={({ pressed }) => [below && styles.below, pressed && styles.pressed]}>
        <View style={[styles.face, { width: size, height: size, borderRadius: size / 2, borderWidth: border, borderColor: RING_COLOR[ring] }]}>
          <Image source={{ uri: coverUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />
        </View>
        <View style={[styles.point, { start: size / 2 - 6, borderTopColor: RING_COLOR[ring] }, below && styles.pointUp]} />
        {glyph && (
          <View style={[styles.glyph, { backgroundColor: ring === 'plain' ? tokens.color.text : RING_COLOR[ring] }]}>
            <AppText variant="caption" bold color={ring === 'new' ? 'text' : 'textOnPrimary'}>{glyph}</AppText>
          </View>
        )}
      </Pressable>
      {caption ? (
        <View pointerEvents="none" style={[styles.caption, { top: height + 2, start: size / 2 - 65 }]}>
          <View style={styles.captionPill}>
            <AppText variant="caption" bold numberOfLines={1} align="center">{caption}</AppText>
          </View>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  below: { marginTop: 8 },
  pointUp: { top: -8, bottom: undefined, transform: [{ rotate: '180deg' }] },
  face: { overflow: 'hidden', backgroundColor: tokens.color.surfaceMuted, shadowColor: '#14213D', shadowOpacity: 0.3, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  point: { position: 'absolute', bottom: -7, width: 0, height: 0, borderStartWidth: 6, borderEndWidth: 6, borderTopWidth: 9, borderStartColor: 'transparent', borderEndColor: 'transparent' },
  glyph: { position: 'absolute', top: -4, end: -6, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: tokens.color.surface },
  caption: { position: 'absolute', width: 130, alignItems: 'center' },
  captionPill: { maxWidth: 130, backgroundColor: tokens.color.surface, borderRadius: tokens.radius.pill, paddingHorizontal: 7 },
  pressed: { transform: [{ scale: 0.92 }] },
});
