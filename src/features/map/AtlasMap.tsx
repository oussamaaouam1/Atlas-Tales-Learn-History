import { usePaginatedQuery, useQuery } from 'convex/react';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';
import { AppText } from '../../components/AppText';
import { DirectionalIcon } from '../../components/DirectionalIcon';
import { Icon } from '../../components/icons';
import { useLanguage } from '../../providers/LanguageProvider';
import { useSession } from '../../providers/SessionProvider';
import { localDate } from '../../services/localDate';
import { useIsPro } from '../../services/pro';
import { storyBadge } from './storyBadge';
import { CoverPin } from './CoverPin';
import { pinRing } from './mapHighlights';
import { StoryCarousel } from './StoryCarousel';
import { tokens } from '../../theme/tokens';
import { groupNearby, storyPoint, worldHeight, worldWidth, type Continent } from './geography';
import { OCEAN, WorldMap } from './WorldMap';
import { continentAspect } from './continentArt';
import { continentProgress } from './continentProgress';
import { PaintedContinent } from './PaintedContinent';

type Story = Doc<'stories'>;
type Props = {
  continent?: Continent;
  openContinent: (continent: Continent) => void;
  openStory: (slug: string) => void;
  openPassport: () => void;
  openSettings?: () => void;
  onBack?: () => void;
};

export function AtlasMap({ continent, openContinent, openStory, openPassport, openSettings, onBack }: Props) {
  const { language, t } = useLanguage();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [choices, setChoices] = useState<Story[]>([]);
  const [selected, setSelected] = useState<string>();
  const { results, status, loadMore } = usePaginatedQuery(api.stories.listForMap, {}, { initialNumItems: 100 });
  const { installToken } = useSession();
  const isPro = useIsPro();
  const passport = useQuery(api.engagement.passport, installToken ? { installToken } : 'skip');
  const continueSlug = useQuery(api.progress.continueReading, installToken ? { installToken } : 'skip');
  const streak = useQuery(api.engagement.streak, installToken ? { installToken, localDate: localDate() } : 'skip');
  const completed = useMemo(() => new Set(passport?.stamps.map((s) => s.slug)), [passport]);
  // Story totals must include every released page at both zoom levels.
  useEffect(() => {
    if (status === 'CanLoadMore') loadMore(100);
  }, [loadMore, status]);
  const stamps = status === 'Exhausted' && passport ? completed : undefined;
  const regions = useMemo(() => continentProgress(results, stamps), [results, stamps]);
  const stories = continent ? regions[continent].stories : [];
  const frame = continent
    ? { width: worldHeight * continentAspect[continent], height: worldHeight }
    : { width: worldWidth, height: worldHeight };
  const contain = Math.min(size.width / frame.width, size.height / frame.height);
  // World: the canvas is exactly the screen and WorldMap spreads the continents to fit it
  // (no crop, no scrolling). Continent: as large as fits, with room for the floating buttons.
  const zoom = continent ? contain * 0.92 : contain;
  const canvasWidth = continent ? frame.width * zoom : size.width;
  const canvasHeight = continent ? frame.height * zoom : size.height;
  const groups = groupNearby(stories.map(story => {
    const p = storyPoint(continent!, story.location.lat, story.location.lng);
    return { x: p.x * canvasWidth, y: p.y * canvasHeight, item: story };
  }), 52);
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const scale = useSharedValue(1);
  const startScale = useSharedValue(1);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const depth = useSharedValue(0);
  const entrance = useSharedValue(continent ? 0.82 : 1);
  useEffect(() => {
    entrance.value = withTiming(1, { duration: 420 });
  }, [entrance]);
  // Pan is clamped to the stage, so the map can never be dragged off screen.
  const stageWidth = size.width;
  const stageHeight = size.height;
  const pan = Gesture.Pan().enabled(!!continent).minDistance(8).onStart(() => {
    startX.value = panX.value;
    startY.value = panY.value;
  }).onUpdate(event => {
    const maxX = Math.max(0, (canvasWidth * scale.value - stageWidth) / 2);
    const maxY = Math.max(0, (canvasHeight * scale.value - stageHeight) / 2);
    panX.value = Math.max(-maxX, Math.min(maxX, startX.value + event.translationX));
    panY.value = Math.max(-maxY, Math.min(maxY, startY.value + event.translationY));
  });
  const pinch = Gesture.Pinch().enabled(!!continent).onStart(() => {
    startScale.value = scale.value;
  }).onUpdate(event => {
    scale.value = Math.max(1, Math.min(2.6, startScale.value * event.scale));
    const maxX = Math.max(0, (canvasWidth * scale.value - stageWidth) / 2);
    const maxY = Math.max(0, (canvasHeight * scale.value - stageHeight) / 2);
    panX.value = Math.max(-maxX, Math.min(maxX, panX.value));
    panY.value = Math.max(-maxY, Math.min(maxY, panY.value));
  });
  const animated = useAnimatedStyle(() => ({
    transform: [{ translateX: panX.value }, { translateY: panY.value - depth.value * 5 }, { scale: scale.value * entrance.value * (1 + depth.value * 0.06) }],
  }));
  function selectStory(story: Story) {
    setChoices([]);
    setSelected(story.slug);
    depth.value = 0;
    depth.value = withTiming(1, { duration: 230 });
    openStory(story.slug);
  }

  return (
    <SafeAreaView style={styles.ocean} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.stage} onLayout={event => setSize(event.nativeEvent.layout)}>
        <GestureDetector gesture={Gesture.Simultaneous(pan, pinch)}>
          <Animated.View style={[styles.canvas, { width: canvasWidth, height: canvasHeight }, animated]}>
            {zoom > 0 && (continent ? (
              <>
                <PaintedContinent key={continent} continent={continent} progress={regions[continent].progress} />
                {groups.map((group, i) => {
                  const single = group.items[0]!;
                  const ring = pinRing(storyBadge(single, Date.now(), { completed: completed.has(single.slug), isPro }), single.slug === continueSlug);
                  const isSelected = group.items.some(s => s.slug === selected);
                  return <CoverPin key={single.slug} x={group.x} y={group.y} size={isSelected ? 54 : 46} coverUrl={single.coverImageUrl} ring={ring}
                    count={group.items.length} delay={i * 60}
                    title={group.items.length > 1 ? t('map.storyCount', { count: group.items.length }) : single.title[language]}
                    caption={group.items.length > 1 ? undefined : single.location.name}
                    onPress={() => group.items.length > 1 ? setChoices(group.items) : selectStory(single)} />;
                })}
              </>
            ) : (
              <WorldMap
                width={canvasWidth}
                height={canvasHeight}
                stories={results}
                regions={regions}
                onContinent={openContinent}
                onStories={(group) => (group.length > 1 ? setChoices(group) : selectStory(group[0]!))}
                completed={completed}
                isPro={isPro}
                continueSlug={continueSlug}
              />
            ))}
          </Animated.View>
        </GestureDetector>
      </View>
      {/* Floating toolbar over the map (design: chips and round buttons float over the art). */}
      <View style={styles.toolbar} pointerEvents="box-none">
        <View style={styles.titleRow}>
          {continent && onBack && (
            <Pressable style={[styles.round, styles.back]} accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={onBack} hitSlop={6}>
              <DirectionalIcon direction="back" size={22} color={tokens.color.primary} />
            </Pressable>
          )}
          <View style={styles.chip}><AppText variant="title" bold>{continent ? t(`map.${continent}`) : t('map.explore')}</AppText></View>
        </View>
        <View style={styles.actions}>
          {streak && (
            <View style={[styles.chip, styles.streak]} accessibilityLabel={streak.currentDays > 0 ? t('map.streak', { count: streak.currentDays }) : t('map.streakNone')}>
              <Icon name="flame" size={18} color={streak.currentDays > 0 ? tokens.color.secondary : tokens.color.textMuted} />
              <AppText bold>{streak.currentDays > 0 ? t('map.streak', { count: streak.currentDays }) : t('map.streakNone')}</AppText>
            </View>
          )}
          <Pressable style={[styles.chip, styles.passport]} accessibilityRole="button" onPress={openPassport}><AppText bold>{t('map.openPassport')}</AppText></Pressable>
          {openSettings && <Pressable style={[styles.chip, styles.settings]} accessibilityRole="button" onPress={openSettings}><AppText bold color="textOnPrimary">{t('map.openSettings')}</AppText></Pressable>}
        </View>
      </View>
      {continent && (
        <View style={styles.footer}>
          {status !== 'Exhausted' && <ActivityIndicator color={tokens.color.primary} accessibilityLabel={t('common.loading')} />}
          {status === 'Exhausted' && stories.length === 0 && <AppText color="textMuted">{t('map.empty')}</AppText>}
        </View>
      )}
      {choices.length > 0 && (
        <StoryCarousel stories={choices} completed={completed} isPro={isPro} continueSlug={continueSlug} onSelect={selectStory} onClose={() => setChoices([])} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  ocean: { flex: 1, backgroundColor: OCEAN },
  toolbar: { position: 'absolute', top: 0, start: 0, end: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 8, gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', ...tokens.shadow.card },
  back: { backgroundColor: tokens.color.surface },
  actions: { flexDirection: 'row', gap: 8 },
  chip: { backgroundColor: '#FFF', borderRadius: 24, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' },
  passport: { backgroundColor: tokens.color.accent },
  settings: { backgroundColor: tokens.color.primary },
  stage: { flex: 1, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', direction: 'ltr' },
  canvas: { position: 'relative', direction: 'ltr' },
  footer: { position: 'absolute', bottom: 6, start: 0, end: 0, alignItems: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
