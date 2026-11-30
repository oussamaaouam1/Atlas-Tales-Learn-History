import { usePaginatedQuery, useQuery } from 'convex/react';
import { Image } from 'expo-image';
import { useCallback, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { DirectionalIcon } from '../../components/DirectionalIcon';
import { Icon } from '../../components/icons';
import { PageCurl } from '../../components/PageCurl';
import { RoundButton } from '../../components/RoundButton';
import { usePageTurn } from '../../components/usePageTurn';
import type { RootScreenProps } from '../../navigation/types';
import { useLanguage } from '../../providers/LanguageProvider';
import { useSession } from '../../providers/SessionProvider';
import { tokens } from '../../theme/tokens';
import { InkStamp, stampHeight } from './InkStamp';
import { PAGE_SLOTS, buildPassport, spreads, stampLook, stampYear, type PassportEntry, type PassportTab } from './passportLogic';
import { PrintingStamp } from './PrintingStamp';
import { passportLeather } from './stampArt';

type Story = Doc<'stories'>;

export const PAPER = '#F6EFDC';
const PAPER_INK = '#8B7B5A';

/**
 * Passport (design 10, BACKLOG #56): a real passport booklet. Continent tabs with counts; each
 * continent fills two-page spreads of cream security paper; earned stories are rubber-stamp ink
 * prints, the others faint outlines. Coming from the end screen, the new stamp is printed with the
 * stamping animation (BACKLOG #57).
 */
export function PassportScreen({ navigation, route }: RootScreenProps<'Passport'>) {
  const justEarned = route.params?.justEarned;
  const { t, isRTL } = useLanguage();
  const { installToken } = useSession();
  const { results } = usePaginatedQuery(api.stories.listForMap, {}, { initialNumItems: 100 });
  const data = useQuery(api.engagement.passport, installToken ? { installToken } : 'skip');
  const passport = useMemo(() => buildPassport(results, data ?? { stamps: [], inProgress: [] }), [results, data]);
  const bySlug = useMemo(() => new Map(results.map((s) => [s.slug, s])), [results]);

  const earnedTab = justEarned ? passport.pages.find((p) => p.entries.some((e) => e.slug === justEarned))?.tab : undefined;
  const [chosenTab, setChosenTab] = useState<PassportTab>();
  const tab = chosenTab ?? earnedTab ?? passport.openTab;
  const page = passport.pages.find((p) => p.tab === tab) ?? passport.pages[0];
  const pageSpreads = spreads(page?.entries ?? []);
  const earnedSpread = justEarned ? pageSpreads.findIndex(([a, b]) => [...a, ...b].some((e) => e.slug === justEarned)) : -1;
  const [chosenSpread, setChosenSpread] = useState<number>();
  const spread = Math.min(chosenSpread ?? Math.max(0, earnedSpread), pageSpreads.length - 1);
  const [left, right] = pageSpreads[spread] ?? [[], []];
  const [printed, setPrinted] = useState(false);

  const [book, setBook] = useState({ width: 0, height: 0 });
  // Paper page turn (BACKLOG #69): arrows or dragging the page; the spread changes under the curl.
  const pagesRef = useRef<ComponentRef<typeof View>>(null);
  const spreadRef = useRef(spread);
  spreadRef.current = spread;
  const lastSpread = pageSpreads.length - 1;
  const canTurn = useCallback((by: 1 | -1) => (by > 0 ? spreadRef.current < lastSpread : spreadRef.current > 0), [lastSpread]);
  const change = useCallback((by: 1 | -1) => setChosenSpread(Math.max(0, Math.min(lastSpread, spreadRef.current + by))), [lastSpread]);
  const pager = usePageTurn({ viewRef: pagesRef, sheet: book.width / 2, height: book.height, rtl: isRTL, canTurn, change });

  const continentName = (p: PassportTab) => (p === 'americas' ? t('passport.americas') : t(`map.${p}`));
  const empty = data !== undefined && passport.collected === 0;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.top}>
        <RoundButton accessibilityLabel={t('end.backToMap')} color={tokens.color.accent} size={46} onPress={() => navigation.popToTop()}>
          <Icon name="home" color={tokens.color.text} />
        </RoundButton>
        <View style={styles.heading}>
          <AppText variant="title" bold numberOfLines={1}>
            {t('passport.title')}
          </AppText>
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {t('passport.collected', { collected: passport.collected, total: passport.total })}
          </AppText>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} style={styles.tabsScroll}>
          {passport.pages.map((p) => {
            const on = p.tab === tab;
            return (
              <Pressable
                key={p.tab}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  setChosenTab(p.tab);
                  setChosenSpread(0);
                }}
                style={[styles.tab, on && styles.tabOn]}
              >
                <AppText variant="caption" bold>
                  {continentName(p.tab)}
                </AppText>
                <View style={[styles.count, on && styles.countOn]}>
                  <AppText variant="caption" bold color={on ? 'textOnPrimary' : 'textMuted'}>
                    {t('passport.tabCount', { collected: p.collected, total: p.total })}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
        {justEarned && printed && (
          <Animated.View entering={FadeIn.duration(300)}>
            <Button label={t('passport.continueQuiz')} onPress={() => navigation.goBack()} />
          </Animated.View>
        )}
      </View>

      <View style={styles.bookRow}>
        <PageArrow visible={spread > 0} direction="back" label={t('passport.prevPages')} onPress={() => void pager.turn(-1)} />
        <GestureDetector gesture={pager.gesture}>
          <View style={styles.book}>
            <Image source={passportLeather} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
            <View style={styles.pages} onLayout={(e) => setBook(e.nativeEvent.layout)}>
              <View ref={pagesRef} collapsable={false} style={StyleSheet.absoluteFill}>
              {book.width > 0 && (
                <Animated.View key={tab} entering={FadeIn.duration(260)} style={styles.spread}>
                  {[left, right].map((entries, side) => (
                    <BookPage
                      key={side}
                      side={side === 0 ? 'start' : 'end'}
                      width={book.width / 2}
                      height={book.height}
                      header={`${continentName(tab).toUpperCase()} · ${t('passport.visas').toUpperCase()}`}
                      number={spread * 2 + side + 1}
                      entries={entries}
                      stories={bySlug}
                      justEarned={justEarned}
                      onPrinted={() => setPrinted(true)}
                    >
                      {empty && side === 1 && (
                        <View style={styles.empty}>
                          <AppText variant="bodyLarge" bold align="center">
                            {t('passport.emptyTitle')}
                          </AppText>
                          <AppText variant="caption" color="textMuted" align="center">
                            {t('passport.emptyBody')}
                          </AppText>
                          <Button label={t('passport.explore')} onPress={() => navigation.popToTop()} />
                        </View>
                      )}
                    </BookPage>
                  ))}
                </Animated.View>
              )}
              </View>
              {pager.curl && (
                <PageCurl
                  from={pager.curl.from}
                  to={pager.curl.to}
                  width={book.width}
                  height={book.height}
                  spine={book.width / 2}
                  sheet={book.width / 2}
                  dir={pager.curl.dir}
                  progress={pager.progress}
                  tilt={pager.curl.tilt}
                />
              )}
            </View>
          </View>
        </GestureDetector>
        <PageArrow visible={spread < pageSpreads.length - 1} direction="forward" label={t('passport.nextPages')} onPress={() => void pager.turn(1)} />
      </View>
    </SafeAreaView>
  );
}

function PageArrow({ visible, direction, label, onPress }: { visible: boolean; direction: 'back' | 'forward'; label: string; onPress: () => void }) {
  if (!visible) return <View style={styles.arrowSpace} />;
  return (
    <RoundButton accessibilityLabel={label} size={40} onPress={onPress}>
      <DirectionalIcon direction={direction} size={18} color={tokens.color.primary} />
    </RoundButton>
  );
}

type PageProps = {
  side: 'start' | 'end';
  width: number;
  height: number;
  header: string;
  number: number;
  entries: PassportEntry[];
  stories: Map<string, Story>;
  justEarned?: string;
  onPrinted: () => void;
  children?: React.ReactNode;
};

const HEADER = 24;

function BookPage({ side, width, height, header, number, entries, stories, justEarned, onPrinted, children }: PageProps) {
  const { language, t } = useLanguage();
  const still = useReducedMotion();
  const area = { width, height: height - HEADER - 16 };
  const size = Math.min(area.width * 0.4, area.height * 0.42);
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', year: 'numeric' }), [language]);
  const yearFormat = useMemo(() => new Intl.NumberFormat(language, { useGrouping: false }), [language]);

  return (
    <View style={[styles.page, { width, height }, side === 'start' ? styles.pageStart : styles.pageEnd]}>
      <View style={[StyleSheet.absoluteFill, styles.clip, side === 'start' ? styles.pageStart : styles.pageEnd]}>
        <PaperPattern width={width} height={height} side={side} />
      </View>
      <View style={styles.pageHeader}>
        <AppText variant="caption" bold style={styles.pageHeaderText} numberOfLines={1}>
          {header}
        </AppText>
      </View>
      {entries.map((entry, i) => {
        const slot = PAGE_SLOTS[i]!;
        const story = stories.get(entry.slug);
        if (!story) return null;
        const look = stampLook(entry.slug);
        const h = stampHeight(look.shape, size);
        const at = { start: slot.x * area.width - size / 2, top: HEADER + slot.y * area.height - h / 2 };
        if (entry.status !== 'earned') {
          return (
            <View key={entry.slug} style={[styles.abs, { start: at.start + (size - h) / 2, top: at.top, width: h, height: h }]} accessibilityLabel={`${story.title[language]}, ${t('passport.locked')}`}>
              <View style={[styles.ghost, { borderRadius: h / 2 }]}>
                <AppText bold style={styles.ghostMark}>
                  ?
                </AppText>
              </View>
              {entry.status === 'inProgress' && (
                <AppText variant="caption" style={styles.pencil} numberOfLines={1}>
                  {t('passport.inProgress')} ✎
                </AppText>
              )}
            </View>
          );
        }
        const y = stampYear(story.era.yearStart);
        const year = y.bc ? t('passport.bc', { year: yearFormat.format(y.year) }) : yearFormat.format(y.year);
        const date = dateFormat.format(new Date(entry.earnedAtMs));
        const stamp = <InkStamp slug={entry.slug} shape={look.shape} ink={look.ink} size={size} title={story.title[language]} year={year} date={date} />;
        const printing = entry.slug === justEarned && !still;
        return (
          <View
            key={entry.slug}
            accessible
            accessibilityLabel={t('passport.stampLabel', { title: story.title[language], date })}
            style={[styles.abs, { start: at.start, top: at.top, width: size, height: h, transform: [{ rotate: `${look.rotate}deg` }] }]}
          >
            {printing ? (
              <PrintingStamp width={size} height={h} label={t('passport.newStamp')} onDone={onPrinted}>
                {stamp}
              </PrintingStamp>
            ) : (
              stamp
            )}
          </View>
        );
      })}
      {children}
      <AppText variant="caption" style={[styles.pageNumber, side === 'start' ? styles.numberStart : styles.numberEnd]}>
        {number}
      </AppText>
    </View>
  );
}

/** Security-paper print drawn in code: fine wave lines and a faint rosette, plus the fold shadow at the spine. */
function PaperPattern({ width, height, side }: { width: number; height: number; side: 'start' | 'end' }) {
  const waves = useMemo(() => {
    const lines: string[] = [];
    for (let k = 0; k < 9; k++) {
      const y0 = height * (0.08 + k * 0.105);
      let d = `M0,${y0.toFixed(1)}`;
      for (let x = 6; x <= width; x += 6) d += ` L${x},${(y0 + 5 * Math.sin(x / 19 + k * 0.9)).toFixed(1)}`;
      lines.push(d);
    }
    return lines;
  }, [width, height]);
  const { isRTL } = useLanguage();
  // The spine is at the page's end edge for the start page, and at its start edge for the end page.
  const spineAtRight = (side === 'start') !== isRTL;
  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height} pointerEvents="none">
      <Defs>
        <LinearGradient id="fold" x1={spineAtRight ? '1' : '0'} y1="0" x2={spineAtRight ? '0' : '1'} y2="0">
          <Stop offset="0" stopColor="#3B2F1A" stopOpacity="0.28" />
          <Stop offset="1" stopColor="#3B2F1A" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      {waves.map((d, i) => (
        <Path key={i} d={d} stroke={i % 2 ? '#9DB4CF' : '#C9A96B'} strokeOpacity={0.28} strokeWidth={0.8} fill="none" />
      ))}
      {[18, 30, 42, 54, 66, 78].map((r) => (
        <Circle key={r} cx={width / 2} cy={height / 2 + 8} r={r} stroke="#C9A96B" strokeOpacity={0.14} strokeWidth={0.8} fill="none" strokeDasharray="2 3" />
      ))}
      <Rect x={spineAtRight ? width - 22 : 0} y={0} width={22} height={height} fill="url(#fold)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: tokens.color.background },
  top: { flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.medium, paddingHorizontal: tokens.spacing.md, paddingTop: tokens.spacing.sm },
  heading: { flexShrink: 1, maxWidth: 220 },
  tabsScroll: { flexGrow: 1, flexShrink: 1 },
  tabs: { gap: 6, alignItems: 'center', paddingHorizontal: 2 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingStart: 12, paddingEnd: 6, minHeight: 38, borderRadius: tokens.radius.pill, backgroundColor: tokens.color.surface, ...tokens.shadow.card },
  tabOn: { backgroundColor: PAPER, borderWidth: 2, borderColor: tokens.color.primary },
  count: { paddingHorizontal: 7, borderRadius: tokens.radius.pill, backgroundColor: tokens.color.surfaceMuted },
  countOn: { backgroundColor: tokens.color.primary },
  bookRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm, padding: tokens.spacing.sm },
  arrowSpace: { width: 40 },
  book: { flex: 1, alignSelf: 'stretch', padding: 9, borderRadius: 16, overflow: 'hidden', backgroundColor: '#1D2F5C', shadowColor: '#14254A', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  pages: { flex: 1 },
  spread: { flex: 1, flexDirection: 'row' },
  page: { backgroundColor: PAPER },
  clip: { overflow: 'hidden' },
  pageStart: { borderTopStartRadius: 9, borderBottomStartRadius: 9 },
  pageEnd: { borderTopEndRadius: 9, borderBottomEndRadius: 9 },
  pageHeader: { height: HEADER, justifyContent: 'flex-end', paddingHorizontal: 14 },
  pageHeaderText: { color: PAPER_INK, letterSpacing: 1.5, fontSize: 11 },
  pageNumber: { position: 'absolute', bottom: 4, color: PAPER_INK, fontSize: 11 },
  numberStart: { start: 14 },
  numberEnd: { end: 14 },
  abs: { position: 'absolute' },
  ghost: { flex: 1, borderWidth: 2, borderStyle: 'dashed', borderColor: '#B9AC8F99', alignItems: 'center', justifyContent: 'center' },
  ghostMark: { color: '#B9AC8F', fontSize: 26, lineHeight: 34 },
  pencil: { position: 'absolute', bottom: -18, start: -6, color: '#6D6A66', transform: [{ rotate: '-4deg' }] },
  empty: { position: 'absolute', top: '22%', start: '12%', end: '12%', alignItems: 'center', gap: tokens.spacing.sm, padding: tokens.spacing.md, borderRadius: tokens.radius.md, backgroundColor: '#FFFDF6E6' },
});
