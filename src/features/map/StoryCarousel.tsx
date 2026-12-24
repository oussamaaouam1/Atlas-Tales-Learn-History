import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useReducedMotion } from 'react-native-reanimated';

import type { Doc } from '../../../convex/_generated/dataModel';
import { AppText } from '../../components/AppText';
import { Icon } from '../../components/icons';
import { useLanguage } from '../../providers/LanguageProvider';
import { tokens } from '../../theme/tokens';
import { RING_COLOR } from './CoverPin';
import { pinRing } from './mapHighlights';
import { storyBadge } from './storyBadge';

type Story = Doc<'stories'>;
type Props = {
  stories: readonly Story[];
  completed: ReadonlySet<string>;
  isPro: boolean;
  continueSlug?: string | null;
  onSelect: (story: Story) => void;
  onClose: () => void;
};

/**
 * Stories that share a spot, as a swipeable row of picture cards (owner, BACKLOG #160) instead of a list
 * of titles: cover, title, year and state. Follows the reading direction (Arabic scrolls from the right).
 */
export function StoryCarousel({ stories, completed, isPro, continueSlug, onSelect, onClose }: Props) {
  const { language, t } = useLanguage();
  const still = useReducedMotion();
  const year = new Intl.NumberFormat(language, { useGrouping: false });
  const now = Date.now();
  return (
    <Animated.View entering={still ? undefined : FadeInDown.duration(220)} exiting={still ? undefined : FadeOutDown.duration(160)} style={styles.panel}>
      <View style={styles.header}>
        <AppText bold>{t('map.storyCount', { count: stories.length })}</AppText>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} hitSlop={8} style={styles.close}>
          <Icon name="close" size={18} color={tokens.color.text} />
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {stories.map((story) => {
          const ring = pinRing(storyBadge(story, now, { completed: completed.has(story.slug), isPro }), story.slug === continueSlug);
          return (
            <Pressable key={story.slug} accessibilityRole="button" accessibilityLabel={story.title[language]} onPress={() => onSelect(story)}
              style={({ pressed }) => [styles.card, { borderColor: RING_COLOR[ring] }, pressed && styles.pressed]}>
              <Image source={{ uri: story.coverImageUrl }} style={styles.cover} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />
              <View style={styles.body}>
                <AppText variant="caption" bold numberOfLines={2}>{story.title[language]}</AppText>
                <AppText variant="caption" color="textMuted" numberOfLines={1}>
                  {year.format(story.era.yearStart)}{ring === 'completed' ? ' · ✓' : ring === 'new' ? ` · ★ ${t('map.new')}` : ''}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', bottom: 8, start: 12, end: 12, backgroundColor: tokens.color.surface, borderRadius: tokens.radius.lg, paddingVertical: 10, ...tokens.shadow.card },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, marginBottom: 6 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: tokens.color.surfaceMuted },
  row: { paddingHorizontal: 12, gap: 10 },
  card: { width: 150, borderRadius: tokens.radius.md, borderWidth: 3, overflow: 'hidden', backgroundColor: tokens.color.surfaceMuted },
  cover: { width: '100%', height: 78 },
  body: { padding: 8, gap: 2 },
  pressed: { transform: [{ scale: 0.96 }] },
});
