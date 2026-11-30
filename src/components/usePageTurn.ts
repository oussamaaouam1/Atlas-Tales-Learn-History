import { makeImageFromView, type SkImage } from '@shopify/react-native-skia';
import { useCallback, useRef, useState, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { Easing, runOnJS, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { dragFold, foldEnd, shouldComplete, swipeDirection, turnSide } from './pageTurnLogic';

export type Curl = { from: SkImage; to: SkImage | null; dir: 1 | -1 };

const TURN_MS = 760;
/** Wait for the next pages to be drawn before photographing them. */
const SETTLE_MS = 120;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type PageViewRef = RefObject<ComponentRef<typeof View> | null>;

/** Photographs a native view. Skia's typing predates React Native's element refs (RN 0.88), hence the cast. */
function snapshot(ref: PageViewRef): Promise<SkImage | null> {
  if (!ref.current) return Promise.resolve(null);
  return makeImageFromView(ref as unknown as RefObject<number>);
}

type Options = {
  viewRef: PageViewRef;
  /** Width of one turning sheet (half a book spread, or a whole single page). */
  sheet: number;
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
export function usePageTurn({ viewRef, sheet, rtl, canTurn, change }: Options) {
  const still = useReducedMotion();
  const fold = useSharedValue(sheet);
  const [curl, setCurl] = useState<Curl | null>(null);
  const active = useRef<{ by: 1 | -1; ready: Promise<void> } | null>(null);

  const finish = useCallback(() => {
    active.current = null;
    setCurl(null);
  }, []);

  const begin = useCallback(
    (by: 1 | -1): Promise<void> | null => {
      if (active.current || !canTurn(by)) return null;
      if (still || sheet <= 0) {
        change(by);
        return null;
      }
      fold.value = sheet;
      const ready = (async () => {
        const from = await snapshot(viewRef);
        if (!from) {
          change(by);
          active.current = null;
          return;
        }
        setCurl({ from, to: null, dir: turnSide(by, rtl) });
        change(by);
        await wait(SETTLE_MS);
        const to = await snapshot(viewRef);
        setCurl((c) => (c ? { ...c, to } : c));
      })();
      active.current = { by, ready };
      return ready;
    },
    [canTurn, change, fold, rtl, sheet, still, viewRef],
  );

  const animateTo = useCallback(
    (target: number, then: () => void) => {
      fold.value = withTiming(target, { duration: TURN_MS, easing: Easing.inOut(Easing.cubic) }, (done) => {
        if (done) runOnJS(then)();
      });
    },
    [fold],
  );

  /** Turn by a button press. */
  const turn = useCallback(
    async (by: 1 | -1) => {
      const ready = begin(by);
      if (!ready) return;
      await ready;
      if (!active.current) return;
      animateTo(foldEnd(sheet), finish);
    },
    [animateTo, begin, finish, sheet],
  );

  const cancel = useCallback(async () => {
    const turning = active.current;
    if (!turning) return;
    await turning.ready;
    animateTo(sheet, () => {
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
        animateTo(foldEnd(sheet), finish);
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
      void begin(swipeDirection(e.translationX, rtl));
    })
    .onUpdate((e) => {
      if (active.current) fold.value = dragFold(sheet, e.translationX);
    })
    .onEnd((e) => {
      void release(e.translationX, e.velocityX);
    });

  return { curl, fold, turn, gesture, turning: curl !== null };
}
