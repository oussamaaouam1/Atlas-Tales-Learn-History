import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '../../components/AppText';
import { DirectionalIcon } from '../../components/DirectionalIcon';
import type { RootScreenProps } from '../../navigation/types';
import { useLanguage } from '../../providers/LanguageProvider';
import { useSoundSettings } from '../../services/sound';
import { tokens } from '../../theme/tokens';
import { MAX_MS, yearAt, yearLabel } from './timeTravelLogic';

const backInTime = require('../../../assets/video/back-in-time.mp4') as number;

/**
 * "Back in time" (owner, BACKLOG #127): the owner's video plays full screen while a year counter, drawn
 * in code (no text in artwork), rolls back from today to the start of the story's era; then the reader
 * fades in. Tap anywhere or Skip to go straight to the story. Reduce motion: straight to the story.
 */
export function TimeTravelScreen({ navigation, route }: RootScreenProps<'TimeTravel'>) {
  const { slug, year } = route.params;
  const reduceMotion = useReducedMotion();
  const done = useRef(false);
  const go = useCallback(() => {
    if (done.current) return;
    done.current = true;
    navigation.replace('Reader', { slug });
  }, [navigation, slug]);

  useEffect(() => {
    if (reduceMotion) go();
  }, [go, reduceMotion]);

  if (reduceMotion) return <View style={styles.root} />;
  return <Travel toYear={year} onDone={go} />;
}

function Travel({ toYear, onDone }: { toYear: number; onDone: () => void }) {
  const { t, language } = useLanguage();
  const { videoVolume } = useSoundSettings();
  const fromYear = useMemo(() => new Date().getFullYear(), []);
  const [shown, setShown] = useState(fromYear);
  const yearFormat = useMemo(() => new Intl.NumberFormat(language, { useGrouping: false }), [language]);

  const player = useVideoPlayer(backInTime, (p) => {
    p.loop = false;
    p.play();
  });
  // The video's own whoosh is the transition sound; it follows the sound-effects switch and level.
  useEffect(() => {
    player.muted = videoVolume === 0;
    player.volume = videoVolume;
  }, [videoVolume, player]);
  useEventListener(player, 'playToEnd', onDone);

  useEffect(() => {
    const started = Date.now();
    let frame = 0;
    const tick = () => {
      const elapsed = Date.now() - started;
      setShown(yearAt(elapsed, fromYear, toYear));
      if (elapsed < MAX_MS) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const safety = setTimeout(onDone, MAX_MS);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(safety);
    };
  }, [fromYear, onDone, toYear]);

  const label = yearLabel(shown);
  const text = label.bc ? t('passport.bc', { year: yearFormat.format(label.year) }) : yearFormat.format(label.year);

  return (
    <Pressable style={styles.root} onPress={onDone} accessibilityRole="button" accessibilityLabel={t('common.skip')}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} pointerEvents="none" />
      <View style={styles.center} pointerEvents="none">
        <Animated.View entering={FadeIn.delay(250).duration(400)}>
          <AppText style={styles.year} align="center" accessibilityLiveRegion="none">
            {text}
          </AppText>
        </Animated.View>
      </View>
      <SafeAreaView style={styles.skipArea} edges={['top', 'left', 'right']} pointerEvents="box-none">
        <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel={t('common.skip')} hitSlop={10} style={({ pressed }) => [styles.skip, pressed && styles.skipPressed]}>
          <AppText bold color="textOnPrimary">
            {t('common.skip')}
          </AppText>
          <DirectionalIcon direction="forward" size={16} color={tokens.color.textOnPrimary} />
        </Pressable>
      </SafeAreaView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6EBD2' },
  center: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, alignItems: 'center', justifyContent: 'center' },
  year: {
    fontSize: 84,
    lineHeight: 100,
    fontWeight: '800',
    color: '#FFE7A3',
    letterSpacing: 2,
    writingDirection: 'ltr',
    textShadowColor: 'rgba(60, 35, 5, 0.85)',
    textShadowRadius: 14,
    textShadowOffset: { width: 0, height: 3 },
  },
  skipArea: { position: 'absolute', top: 0, start: 0, end: 0, alignItems: 'flex-end', padding: tokens.spacing.md },
  skip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: tokens.spacing.md,
    borderRadius: tokens.radius.pill,
    backgroundColor: 'rgba(20, 33, 61, 0.55)',
  },
  skipPressed: { opacity: 0.8, transform: [{ scale: 0.96 }] },
});
