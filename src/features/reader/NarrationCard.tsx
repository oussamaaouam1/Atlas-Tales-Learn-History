import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import type { ComponentRef, RefObject } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Icon } from '../../components/icons';
import { useLanguage } from '../../providers/LanguageProvider';
import { tokens } from '../../theme/tokens';
import { guideExplorer } from '../onboarding/onboardingArt';
import { formatClock } from './readerLogic';

interface NarrationCardProps {
  playing: boolean;
  loading: boolean;
  chapter: number;
  chapterCount: number;
  elapsedSec: number;
  totalSec: number;
  /** 0–1 story progress for the fill and the guide knob. */
  progress: number;
  /** 0–1 positions of the chapter starts. */
  marks: readonly number[];
  onTogglePlay: () => void;
  /** The view behind the card (a BlurTargetView) that Android blurs for the frosted glass; iOS needs none. */
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
}

/**
 * Top-centre narration bar (design 7D): play/pause, chapter, clock and a progress bar whose knob is
 * the guide. Progress fills in reading direction (right to left in Arabic).
 */
export function NarrationCard({ playing, loading, chapter, chapterCount, elapsedSec, totalSec, progress, marks, onTogglePlay, blurTarget }: NarrationCardProps) {
  const { t } = useLanguage();
  // 'start' is measured from the right in Arabic, so the bar fills in reading direction by itself.
  const at = (fraction: number) => ({ start: `${fraction * 100}%` }) as const;

  return (
    <View style={styles.card}>
      {/* Frosted glass (owner, BACKLOG #122): the picture shows softly blurred behind the player. */}
      <BlurView
        intensity={55}
        tint="light"
        blurTarget={blurTarget}
        blurMethod="dimezisBlurViewSdk31Plus"
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playing ? t('reader.pause') : t('reader.play')}
          onPress={onTogglePlay}
          hitSlop={8}
          style={({ pressed }) => [styles.play, loading && styles.loading, pressed && styles.pressed]}
        >
          <View style={styles.playShine} pointerEvents="none" />
          <Icon name={playing ? 'pause' : 'play'} size={22} color={loading ? tokens.color.secondary : '#FFFFFF'} />
        </Pressable>
        <View style={styles.texts}>
          <AppText variant="caption" bold>
            {t('reader.chapterOf', { n: chapter, total: chapterCount })}
          </AppText>
          {/* Clock in Western digits, always left-to-right (§8). */}
          <AppText variant="caption" color="textMuted" style={styles.clock}>
            {formatClock(elapsedSec)} / {formatClock(totalSec)}
          </AppText>
        </View>
        <Icon name="wave" size={26} color={playing ? tokens.color.primary : '#9FB4D6'} />
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { start: 0, width: `${progress * 100}%` }]} />
        {marks.slice(1).map((m) => (
          <View key={m} style={[styles.mark, at(m)]} />
        ))}
        <View style={[styles.knob, at(progress)]}>
          <Image source={guideExplorer.wave[1]} style={styles.knobFace} contentFit="cover" contentPosition="top" accessibilityIgnoresInvertColors />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 300,
    paddingHorizontal: tokens.spacing.md,
    paddingTop: tokens.spacing.sm,
    paddingBottom: tokens.spacing.medium,
    borderRadius: tokens.radius.md,
    // Frosted glass over the illustration (owner, BACKLOG #122): blur layer + a light white tint so the
    // text stays readable. No drop shadow: on Android an elevation shadow shows through a translucent card
    // as a grey block; a light edge instead.
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm },
  // Glass button (owner, BACKLOG #122): translucent orange over the card's blur, a bright rim and a soft
  // top highlight. No second BlurView inside the card (nested blurs misbehave on Android).
  play: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 122, 61, 0.6)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  playShine: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    height: '50%',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  loading: { backgroundColor: 'rgba(255, 231, 219, 0.5)', borderWidth: 3, borderColor: tokens.color.secondary },
  pressed: { transform: [{ scale: 0.96 }] },
  texts: { flex: 1 },
  clock: { writingDirection: 'ltr', textAlign: 'auto' },
  track: { height: 6, marginTop: tokens.spacing.sm, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.55)', justifyContent: 'center' },
  fill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 3, backgroundColor: tokens.color.primary },
  mark: {
    position: 'absolute',
    width: 10,
    height: 10,
    marginStart: -5,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: '#9FB4D6',
    backgroundColor: '#FFFFFF',
  },
  knob: {
    position: 'absolute',
    width: 24,
    height: 24,
    marginStart: -12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: tokens.color.accent,
    backgroundColor: '#FFE9A8',
    overflow: 'hidden',
  },
  knobFace: { width: 40, height: 46, marginStart: -8, marginTop: -2 },
});
