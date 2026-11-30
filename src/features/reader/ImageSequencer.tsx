import type { SkImage } from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { PageCurl } from '../../components/PageCurl';
import { randomTilt } from '../../components/pageTurnLogic';
import { loadSkImage } from '../../components/skiaImages';

const CROSSFADE_MS = 700; // design token: image-crossfade 700 ms, ease-in-out
const PAN_MS = 10_000; // design: slow pan runs 8–12 s
const FLIP_MS = 650; // page turn (owner, BACKLOG #37)
const CURL_MS = 1300; // paper page curl, slowed down (owner, BACKLOG #75, #77)
const CURL_LOAD_TIMEOUT_MS = 1500;
/** Average zoom of the slow pan-and-zoom, so the curling picture lines up with the art. */
const ART_ZOOM = 1.06;

export type TurnDirection = 'forward' | 'back';

interface Layer {
  key: string;
  url: string;
  page: number;
  /** Alternates the Ken Burns direction so consecutive images do not move the same way. */
  variant: number;
  /** Set on the outgoing picture when the page changes: it flips away like a book page. */
  leaving?: TurnDirection;
}

interface ImageSequencerProps {
  url: string | undefined;
  imageKey: string;
  page: number;
  /** Reading direction of the story text: Arabic books turn the other way. */
  rtl: boolean;
  dimmed?: boolean;
}

/**
 * Full-bleed story art (§7.2): crossfade between images of a page, a paper page curl between pages
 * (BACKLOG #75; falls back to the earlier hinged flip if the art cannot be loaded for the curl), and a
 * slow pan-and-zoom. The art itself never mirrors. Reduce motion: plain crossfade, no pan or turn.
 */
export function ImageSequencer({ url, imageKey, page, rtl, dimmed = false }: ImageSequencerProps) {
  const still = useReducedMotion();
  const [layers, setLayers] = useState<Layer[]>([]);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });

  // Keep the picture on screen decoded for the curl, so a turn can start at once.
  useEffect(() => {
    if (url && !still) void loadSkImage(url);
  }, [url, still]);

  useEffect(() => {
    if (!url) return;
    setLayers((current) => {
      const top = current.at(-1);
      if (top?.key === imageKey) return current;
      const variant = (top?.variant ?? 0) + 1;
      const next: Layer = { key: imageKey, url, page, variant };
      if (!top || still || top.page === page) {
        // Same page (or first image): the new image fades in over the previous one.
        return [...current.filter((l) => !l.leaving).slice(-1), next];
      }
      // New page: the new picture sits underneath, the old one turns away on top.
      const direction: TurnDirection = page > top.page ? 'forward' : 'back';
      return [next, { ...top, leaving: direction }];
    });
  }, [url, imageKey, page, still]);

  const remove = (key: string) => setLayers((current) => current.filter((l) => l.key !== key));

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} pointerEvents="none" onLayout={onLayout}>
      {layers.map((layer) =>
        layer.leaving ? (
          <CurlingLayer
            key={`${layer.key}-leaving`}
            layer={layer}
            nextUrl={layers[0]?.url ?? layer.url}
            rtl={rtl}
            width={size.width}
            height={size.height}
            onDone={() => remove(layer.key)}
          />
        ) : (
          <ArtLayer key={layer.key} layer={layer} fadeIn={layers.length > 1 && !layers.some((l) => l.leaving)} still={still} />
        ),
      )}
      {dimmed && <View style={[StyleSheet.absoluteFill, styles.dim]} />}
    </View>
  );
}

function ArtLayer({ layer, fadeIn, still }: { layer: Layer; fadeIn: boolean; still: boolean }) {
  const opacity = useSharedValue(fadeIn ? 0 : 1);
  const pan = useSharedValue(0);
  useEffect(() => {
    opacity.value = withTiming(1, { duration: CROSSFADE_MS, easing: Easing.inOut(Easing.ease) });
    if (!still) pan.value = withTiming(1, { duration: PAN_MS, easing: Easing.linear });
  }, [opacity, pan, still]);

  const direction = layer.variant % 2 === 0 ? 1 : -1;
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { scale: 1.04 + pan.value * 0.06 },
      { translateX: direction * (pan.value - 0.5) * 18 },
      { translateY: (pan.value - 0.5) * -8 },
    ],
  }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Image source={{ uri: layer.url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} accessibilityIgnoresInvertColors />
    </Animated.View>
  );
}

/**
 * The previous page curling away like paper (BACKLOG #75). Both pictures are decoded for Skia first;
 * meanwhile the old picture stays in place. Going back, the previous page uncurls over the current
 * one. If the pictures cannot be loaded in time, the hinged flip below is used instead.
 */
function CurlingLayer(props: { layer: Layer; nextUrl: string; rtl: boolean; width: number; height: number; onDone: () => void }) {
  const { layer, nextUrl, rtl, width, height, onDone } = props;
  const back = layer.leaving === 'back';
  const [images, setImages] = useState<{ from: SkImage; to: SkImage } | 'flip' | null>(null);
  // Going back the previous page comes back flat: the same turn played backwards.
  const progress = useSharedValue(back ? 1 : 0);
  const [tilt] = useState(() => randomTilt());
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    let live = true;
    const started = Date.now();
    const timeout = new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), CURL_LOAD_TIMEOUT_MS));
    void Promise.race([Promise.all([loadSkImage(layer.url), loadSkImage(nextUrl)]), timeout]).then((result) => {
      if (!live) return;
      if (result === 'timeout' || !result[0] || !result[1] || width <= 0) {
        if (result === 'timeout') console.warn('[pageTurn] art not ready in time; using the simple flip');
        setImages('flip');
        return;
      }
      if (__DEV__) console.log(`[pageTurn] story art ready in ${Date.now() - started} ms`);
      setImages({ from: result[0], to: result[1] });
    });
    return () => {
      live = false;
    };
  }, [layer.url, nextUrl, width]);

  useEffect(() => {
    if (!images || images === 'flip') return;
    const finish = () => done.current();
    progress.value = withTiming(back ? 0 : 1, { duration: CURL_MS, easing: Easing.inOut(Easing.cubic) }, (finished) => {
      if (finished) runOnJS(finish)();
    });
  }, [images, back, progress]);

  if (images === 'flip') return <FlippingLayer layer={layer} rtl={rtl} onDone={onDone} />;
  if (!images) {
    return (
      <View style={[StyleSheet.absoluteFill, { transform: [{ scale: ART_ZOOM }] }]}>
        <Image source={{ uri: layer.url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} accessibilityIgnoresInvertColors />
      </View>
    );
  }
  // The spine is the left edge in left-to-right stories and the right edge in Arabic ones.
  // Going back, the previous page is the sheet: it lies turned over and comes back flat.
  return (
    <PageCurl
      from={back ? images.to : images.from}
      to={back ? images.from : images.to}
      width={width}
      height={height}
      spine={rtl ? width : 0}
      sheet={width}
      dir={rtl ? -1 : 1}
      progress={progress}
      tilt={tilt}
      fit="cover"
      zoom={ART_ZOOM}
      single
    />
  );
}

/**
 * The previous page turning away: it rotates around the spine edge (left for left-to-right stories,
 * right for Arabic; reversed when going back) with a soft shadow, then disappears.
 */
function FlippingLayer({ layer, rtl, onDone }: { layer: Layer; rtl: boolean; onDone: () => void }) {
  const progress = useSharedValue(0);
  // Keep the latest callback without restarting the animation on every parent render.
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const finish = () => done.current();
    progress.value = withTiming(1, { duration: FLIP_MS, easing: Easing.inOut(Easing.cubic) }, (finished) => {
      if (finished) runOnJS(finish)();
    });
  }, [progress]);

  // Forward in a left-to-right book: the page lifts at the right and turns over the left spine.
  const spineLeft = (layer.leaving === 'forward') !== rtl;
  const sign = spineLeft ? -1 : 1;
  const style = useAnimatedStyle(() => ({
    opacity: progress.value > 0.92 ? (1 - progress.value) / 0.08 : 1,
    transform: [{ perspective: 1400 }, { rotateY: `${sign * progress.value * 95}deg` }, { scale: 1 - progress.value * 0.04 }],
  }));
  const shade = useAnimatedStyle(() => ({ opacity: progress.value * 0.45 }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: spineLeft ? 'left' : 'right' }, style]}>
      <Image source={{ uri: layer.url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} accessibilityIgnoresInvertColors />
      <Animated.View style={[StyleSheet.absoluteFill, styles.pageShade, shade]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#2B3A55', overflow: 'hidden', direction: 'ltr' },
  dim: { backgroundColor: 'rgba(20, 33, 61, 0.55)' },
  pageShade: { backgroundColor: '#14213D' },
});
