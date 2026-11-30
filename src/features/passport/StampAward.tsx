import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming, Easing } from 'react-native-reanimated';
import { useEffect, useMemo } from 'react';

import type { Doc } from '../../../convex/_generated/dataModel';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { DirectionalIcon } from '../../components/DirectionalIcon';
import { Icon } from '../../components/icons';
import { RoundButton } from '../../components/RoundButton';
import { useLanguage } from '../../providers/LanguageProvider';
import { tokens } from '../../theme/tokens';
import { InkStamp } from './InkStamp';
import { PAPER } from './PassportScreen';
import { stampLook, stampYear } from './passportLogic';

type Props = { story: Doc<'stories'>; earnedAtMs: number; onAdd: () => void; onSkip: () => void };

/**
 * End of story, stamp award (design 9A): the new stamp grows in (0.6 → 1.08 → 1 over 900 ms, no
 * flashing), then "Add to my passport" prints it in the booklet, or the reader goes on to the quiz.
 */
export function StampAward({ story, earnedAtMs, onAdd, onSkip }: Props) {
  const { language, t } = useLanguage();
  const still = useReducedMotion();
  const scale = useSharedValue(still ? 1 : 0.6);
  const opacity = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    opacity.value = withTiming(1, { duration: 300 });
    scale.value = withSequence(withTiming(1.08, { duration: 600, easing: Easing.out(Easing.cubic) }), withTiming(1, { duration: 300 }));
  }, [still, scale, opacity]);
  const grow = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));

  const look = stampLook(story.slug);
  const y = stampYear(story.era.yearStart);
  const yearText = useMemo(() => new Intl.NumberFormat(language, { useGrouping: false }).format(y.year), [language, y.year]);
  const year = y.bc ? t('passport.bc', { year: yearText }) : yearText;
  const date = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(earnedAtMs));

  return (
    <View style={styles.root}>
      <View style={styles.close}>
        <RoundButton accessibilityLabel={t('common.close')} size={46} onPress={onSkip}>
          <Icon name="close" color={tokens.color.text} />
        </RoundButton>
      </View>
      <Animated.View style={[styles.medal, grow]}>
        <View style={[styles.paper, { transform: [{ rotate: `${look.rotate}deg` }] }]}>
          <InkStamp slug={story.slug} shape="round" ink={look.ink} size={190} title={story.title[language]} year={year} date={date} />
        </View>
      </Animated.View>
      <Animated.View entering={still ? undefined : FadeIn.delay(500).duration(400)} style={styles.text}>
        <View style={styles.badge}>
          <AppText variant="caption" bold>
            ★ {t('award.badge')}
          </AppText>
        </View>
        <AppText variant="display" bold>
          {t('award.title')}
        </AppText>
        <AppText variant="bodyLarge" color="textMuted">
          {story.title[language]} · {year}
        </AppText>
        <View style={styles.actions}>
          <Button label={t('award.add')} onPress={onAdd} />
          <Pressable accessibilityRole="button" onPress={onSkip} style={styles.link} hitSlop={8}>
            <AppText bold color="primary">
              {t('award.quiz')}
            </AppText>
            <DirectionalIcon direction="forward" size={16} color={tokens.color.primary} />
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: tokens.spacing.xl, padding: tokens.spacing.lg },
  close: { position: 'absolute', top: tokens.spacing.md, start: tokens.spacing.md },
  medal: { width: 250, height: 250, borderRadius: 125, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFE9A8', borderWidth: 10, borderColor: '#FFF6D6', ...tokens.shadow.card },
  paper: { width: 214, height: 214, borderRadius: 107, alignItems: 'center', justifyContent: 'center', backgroundColor: PAPER },
  text: { flexShrink: 1, maxWidth: 440, gap: tokens.spacing.sm, alignItems: 'flex-start' },
  badge: { paddingHorizontal: 10, borderRadius: tokens.radius.pill, backgroundColor: tokens.color.accent },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: tokens.spacing.lg, marginTop: tokens.spacing.sm },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
