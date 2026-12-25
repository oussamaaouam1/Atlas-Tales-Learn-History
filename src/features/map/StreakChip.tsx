import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, useReducedMotion } from 'react-native-reanimated';

import { AppText } from '../../components/AppText';
import { Icon } from '../../components/icons';
import { useLanguage } from '../../providers/LanguageProvider';
import { tokens } from '../../theme/tokens';
import { STREAK_INTRO_MS, takeStreakIntro } from './streakIntro';

/**
 * Daily streak chip (owner, #165/#167): when the app opens it shows the full sentence ("3-day streak" /
 * "Start a streak today"), then smoothly shrinks to the flame and the day count so the map stays clear.
 * The sentence is always its spoken label. Reduce motion: no animation, same timing.
 */
export function StreakChip({ days }: { days: number }) {
  const { language, t } = useLanguage();
  const still = useReducedMotion();
  const [full, setFull] = useState(takeStreakIntro);
  useEffect(() => {
    if (!full) return;
    const timer = setTimeout(() => setFull(false), STREAK_INTRO_MS);
    return () => clearTimeout(timer);
  }, [full]);
  const sentence = days > 0 ? t('map.streak', { count: days }) : t('map.streakNone');
  return (
    <Animated.View layout={still ? undefined : LinearTransition.duration(380)} accessible accessibilityLabel={sentence} style={styles.chip}>
      <Icon name="flame" size={18} color={days > 0 ? tokens.color.secondary : tokens.color.textMuted} />
      {full ? (
        <Animated.View key="full" exiting={still ? undefined : FadeOut.duration(200)}>
          <AppText bold numberOfLines={1}>{sentence}</AppText>
        </Animated.View>
      ) : days > 0 ? (
        <Animated.View key="short" entering={still ? undefined : FadeIn.delay(200).duration(220)}>
          <AppText bold>{new Intl.NumberFormat(language).format(days)}</AppText>
        </Animated.View>
      ) : (
        <View />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, overflow: 'hidden',
    backgroundColor: '#FFF', borderRadius: 24, paddingHorizontal: 12, minHeight: 44, minWidth: 44,
  },
});
