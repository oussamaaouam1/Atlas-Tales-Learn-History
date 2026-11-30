import { makeImageFromView, type SkImage } from '@shopify/react-native-skia';
import { useCallback, useRef, useState, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { Easing, runOnJS, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { dragProgress, randomTilt, shouldComplete, swipeDirection, tiltForTouch, turnSide } from './pageTurnLogic';

export type Curl = { from: SkImage; to: SkImage | null; dir: 1 | -1; tilt: number };

const TURN_MS = 1100; // slower, closer to a real page (owner, BACKLOG #77)
/** Wait for the next pages to be drawn before photographing them. */
const SETTLE_MS = 120;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type PageViewRef = RefObject<ComponentRef<typeof View> | null>;

/** Longest wait for a view photograph; past it the pages change without the curl. */
const SNAPSHOT_TIMEOUT_MS = 1500;

/**
 * Photographs a native view, or null if the platform cannot (the turn then happens without the
 * curl instead of getting stuck). Skia's typing predates React Native's element refs (RN 0.88),
 * hence the cast.
 */
async function snapshot(ref: PageViewRef): Promise<SkImage | null> {
  if (!ref.current) {
    console.warn('[pageTurn] no view to photograph');
    return null;
  }
  const started = Date.now();
  try {
    const image = await Promise.race([
      makeImageFromView(ref as unknown as RefObject<number>),
      wait(SNAPSHOT_TIMEOUT_MS).then(() => 'timeout' as const),
    ]);
    if (image === 'timeout') {
      console.warn(`[pageTurn] view photograph timed out after ${SNAPSHOT_TIMEOUT_MS} ms`);
      return null;
    }
    if (!image) console.warn('[pageTurn] view photograph returned nothing');
    else if (__DEV__) console.log(`[pageTurn] photographed ${image.width()}x${image.height()} in ${Date.now() - started} ms`);
    return image;
  } catch (e) {
    console.warn('[pageTurn] view photograph failed:', e instanceof Error ? e.message : String(e));
    return null;
  }
}

type Options = {
  viewRef: PageViewRef;
  /** Width of one turning sheet (half a book spread, or a whole single page). */
  sheet: number;
  /** Height of the pages, for the corner a finger grabs. */
  height: number;
  rtl: boolean;
  canTurn: (by: 1 | -1) => boolean;
  /** Show the next (or previous) pages underneath; called once the current ones are photographed. */
  change: (by: 1 | -1) => void;
};

/**
 * Drives a paper page turn (BACKLOG #69): photograph the current pages, change to the next ones
 * underneath, then curl the photograph away with `PageCurl`. Arrows animate on their own; a pan
 * gesture lets the page follow the finger and either completes or falls back. With the OS
 * reduce-motion setting the pages simply change.
 */
export function usePageTurn({ viewRef, sheet, height, rtl, canTurn, change }: Options) {
  const still = useReducedMotion();
  const progress = useSharedValue(0);
  const [curl, setCurl] = useState<Curl | null>(null);
  const active = useRef<{ by: 1 | -1; ready: Promise<void> } | null>(null);

  const finish = useCallback(() => {
    active.current = null;
    setCurl(null);
  }, []);

  const begin = useCallback(
    (by: 1 | -1, tilt: number = randomTilt()): Promise<void> | null => {
      if (active.current || !canTurn(by)) return null;
      if (still || sheet <= 0) {
        change(by);
        return null;
      }
      progress.value = 0;
      const ready = (async () => {
        const from = await snapshot(viewRef);
        if (!from) {
          change(by);
          active.current = null;
          return;
        }
        setCurl({ from, to: null, dir: turnSide(by, rtl), tilt });
        change(by);
        await wait(SETTLE_MS);
        const to = await snapshot(viewRef);
        setCurl((c) => (c ? { ...c, to } : c));
      })().catch((e: unknown) => {
        console.warn('[pageTurn] turn failed:', e instanceof Error ? e.message : String(e));
        finish();
      });
      active.current = { by, ready };
      return ready;
    },
    [canTurn, change, finish, progress, rtl, sheet, still, viewRef],
  );

  const animateTo = useCallback(
    (target: number, then: () => void) => {
      progress.value = withTiming(target, { duration: TURN_MS, easing: Easing.inOut(Easing.cubic) }, (done) => {
        if (done) runOnJS(then)();
      });
    },
    [progress],
  );

  /** Turn by a button press. */
  const turn = useCallback(
    async (by: 1 | -1) => {
      const ready = begin(by);
      if (!ready) return;
      await ready;
      if (!active.current) return;
      animateTo(1, finish);
    },
    [animateTo, begin, finish, sheet],
  );

  const cancel = useCallback(async () => {
    const turning = active.current;
    if (!turning) return;
    await turning.ready;
    animateTo(0, () => {
      change(turning.by === 1 ? -1 : 1);
      finish();
    });
  }, [animateTo, change, finish, sheet]);

  const release = useCallback(
    async (translationX: number, velocityX: number) => {
      const turning = active.current;
      if (!turning) return;
      if (shouldComplete(sheet, translationX, velocityX, turning.by, rtl)) {
        await turning.ready;
        animateTo(1, finish);
      } else {
        await cancel();
      }
    },
    [animateTo, cancel, finish, rtl, sheet],
  );

  const gesture = Gesture.Pan()
    .activeOffsetX([-16, 16])
    .runOnJS(true)
    .onStart((e) => {
      void begin(swipeDirection(e.translationX, rtl), tiltForTouch(e.y, height));
    })
    .onUpdate((e) => {
      if (active.current) progress.value = dragProgress(sheet, e.translationX);
    })
    .onEnd((e) => {
      void release(e.translationX, e.velocityX);
    });

  return { curl, progress, turn, gesture, turning: curl !== null };
}
