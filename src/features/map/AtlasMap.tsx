import { Image } from 'expo-image';
import { usePaginatedQuery, useQuery } from 'convex/react';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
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
import { tokens } from '../../theme/tokens';
import { continentAt, groupNearby, storyPoint, worldHeight, worldWidth, type Continent } from './geography';
import { OCEAN, WorldMap } from './WorldMap';
import { continentArt, continentAspect } from './continentArt';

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
  const streak = useQuery(api.engagement.streak, installToken ? { installToken, localDate: localDate() } : 'skip');
  const completed = useMemo(() => new Set(passport?.stamps.map((s) => s.slug)), [passport]);
  const stories = useMemo(() => continent ? results.filter(s => continentAt(s.location.lat, s.location.lng) === continent) : [], [results, continent]);
  const showMore = status === 'CanLoadMore';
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
  }), 44);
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
                <Image source={continentArt[continent]} style={StyleSheet.absoluteFill} contentFit="fill" accessibilityIgnoresInvertColors />
                {groups.map(group => {
                  const isSelected = group.items.some(s => s.slug === selected);
                  const single = group.items[0]!;
                  const badge = storyBadge(single, Date.now(), { completed: completed.has(single.slug), isPro });
                  const isNew = group.items.some(s => storyBadge(s, Date.now(), { completed: completed.has(s.slug), isPro }) === 'new');
                  return <Pressable key={single.slug} accessibilityRole="button" accessibilityLabel={group.items.length > 1 ? t('map.storyCount', { count: group.items.length }) : single.title[language]}
                    onPress={() => group.items.length > 1 ? setChoices(group.items) : selectStory(single)}
                    style={[styles.pin, { start: group.x - 22, top: group.y - 40 }, isNew && styles.newPin, group.items.length === 1 && badge === 'completed' && styles.donePin, isSelected && styles.selectedPin]}>
                    <AppText bold align="center" color={group.items.length === 1 && badge === 'completed' ? 'textOnPrimary' : 'text'}>{group.items.length > 1 ? group.items.length : badge === 'completed' ? '✓' : isNew ? '★' : '◆'}</AppText>
                    <View style={styles.pinPoint} />
                    <View style={styles.pinLabel}>
                      <AppText variant="caption" bold numberOfLines={1}>{single.location.name}</AppText>
                    </View>
                  </Pressable>;
                })}
              </>
            ) : (
              <WorldMap
                width={canvasWidth}
                height={canvasHeight}
                stories={results}
                onContinent={openContinent}
                onStories={(group) => (group.length > 1 ? setChoices(group) : selectStory(group[0]!))}
                completed={completed}
                isPro={isPro}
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
          {status === 'LoadingFirstPage' && <ActivityIndicator color={tokens.color.primary} accessibilityLabel={t('common.loading')} />}
          {status === 'Exhausted' && stories.length === 0 && <AppText color="textMuted">{t('map.empty')}</AppText>}
          {showMore && <Pressable accessibilityRole="button" style={styles.chip} onPress={() => loadMore(100)}><AppText>{t('map.more')}</AppText></Pressable>}
          {stories.length > 0 && <View style={styles.label}><AppText variant="caption" bold>★ {t('map.new')}   ◆ {t('map.storyPin')}</AppText></View>}
        </View>
      )}
      <Modal visible={choices.length > 0} transparent animationType="fade" onRequestClose={() => setChoices([])}>
        <View style={styles.scrim}>
          <View style={styles.picker}>
            <Pressable style={styles.chip} accessibilityRole="button" onPress={() => setChoices([])}><AppText>{t('common.close')}</AppText></Pressable>
            <ScrollView>
              {choices.map((story, index) => <Pressable key={story.slug} style={styles.chip} accessibilityRole="button" onPress={() => selectStory(story)}><AppText bold>{new Intl.NumberFormat(language).format(index + 1)}. {story.title[language]}</AppText></Pressable>)}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  label: { backgroundColor: '#FFF', borderRadius: 22, paddingHorizontal: 8, paddingVertical: 3, ...tokens.shadow.card },
  footer: { position: 'absolute', bottom: 6, start: 0, end: 0, alignItems: 'center' },
  pin: { position: 'absolute', width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: tokens.color.text, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', ...tokens.shadow.card },
  pinPoint: { position: 'absolute', bottom: -6, height: 8, width: 8, borderRadius: 2, backgroundColor: tokens.color.text, transform: [{ rotate: '45deg' }] },
  donePin: { backgroundColor: tokens.color.success, borderColor: '#FFF' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  newPin: { backgroundColor: tokens.color.secondary, borderColor: '#FFF' },
  pinLabel: { position: 'absolute', top: 47, minWidth: 60, maxWidth: 130, alignItems: 'center', backgroundColor: '#FFF', paddingHorizontal: 7, borderRadius: 14 },
  selectedPin: { borderColor: tokens.color.primary, transform: [{ scale: 1.16 }] },
  scrim: { flex: 1, backgroundColor: tokens.color.overlay, alignItems: 'center', justifyContent: 'center', padding: 16 },
  picker: { backgroundColor: '#FFF', borderRadius: 24, padding: 12, width: '85%', maxWidth: 440, maxHeight: '90%' },
});
