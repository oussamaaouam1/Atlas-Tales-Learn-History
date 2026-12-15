import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedGuide } from '../../components/AnimatedGuide';
import { AppText } from '../../components/AppText';
import { Icon, type IconName } from '../../components/icons';
import { useLanguage } from '../../providers/LanguageProvider';
import { useSession } from '../../providers/SessionProvider';
import { tokens } from '../../theme/tokens';
import { guideNavigator } from '../onboarding/onboardingArt';
import type { RootScreenProps } from '../../navigation/types';
import { AccountSection } from './AccountSection';
import { DownloadsSection } from './DownloadsSection';
import { LanguagePicker } from './LanguagePicker';
import { SoundSection } from './SoundSection';

type Tab = 'language' | 'sounds' | 'downloads' | 'account';

/**
 * Settings / parent portal. One space per topic (owner, BACKLOG #132) instead of one long scroll:
 * a tab rail at the start, the chosen space beside it. Language keeps the guide pointing at the cards
 * (BACKLOG #23); the family account stays behind the parent gate (BACKLOG #98).
 */
export function SettingsScreen({ navigation }: RootScreenProps<'Settings'>) {
  const { t, language, setLanguage } = useLanguage();
  const { ownerKey, status } = useSession();
  const { height: screenHeight } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('language');
  // Sits under the navigation header, so a little smaller than on the onboarding screen.
  const guideHeight = Math.min(screenHeight * 0.68, 380);
  const guideWidth = (guideHeight * 1024) / 1180;

  const tabs: { key: Tab; label: string; icon: IconName }[] = [
    { key: 'language', label: t('settings.language'), icon: 'globe' },
    { key: 'sounds', label: t('settings.sounds'), icon: 'speaker' },
    { key: 'downloads', label: t('offline.downloads'), icon: 'download' },
    { key: 'account', label: t('account.title'), icon: 'person' },
  ];

  return (
    <SafeAreaView style={styles.root} edges={['bottom', 'left', 'right']}>
      <View style={styles.row}>
        <View style={styles.rail} accessibilityRole="tablist">
          {tabs.map((item) => {
            const selected = item.key === tab;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={item.label}
                onPress={() => setTab(item.key)}
                style={({ pressed }) => [styles.tab, selected && styles.tabOn, pressed && styles.tabPressed]}
              >
                <Icon name={item.icon} size={22} color={selected ? '#FFFFFF' : tokens.color.primary} />
                <AppText bold numberOfLines={2} style={[styles.tabLabel, selected && styles.tabLabelOn]}>
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {tab === 'language' ? (
          <View style={styles.languagePane}>
            <AnimatedGuide frames={guideNavigator.point} width={guideWidth} height={guideHeight} />
            <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
              <AppText variant="title" bold>
                {t('settings.language')}
              </AppText>
              <LanguagePicker selected={language} onSelect={(next) => void setLanguage(next)} />
            </ScrollView>
          </View>
        ) : (
          <ScrollView key={tab} style={styles.scroll} contentContainerStyle={styles.content}>
            {tab === 'sounds' && <SoundSection />}
            {tab === 'downloads' && <DownloadsSection onPlay={(slug) => navigation.navigate('Reader', { slug })} />}
            {tab === 'account' && (
              <>
                <AccountSection />
                {/* Technical install ID on one small line (always left-to-right). */}
                <AppText variant="caption" color="textMuted" selectable numberOfLines={1} style={styles.installId}>
                  {t('settings.installId')}: {ownerKey ?? '…'} · {status}
                </AppText>
              </>
            )}
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: tokens.color.background },
  row: { flex: 1, flexDirection: 'row', gap: tokens.spacing.lg, paddingHorizontal: tokens.spacing.lg },
  rail: { width: 190, gap: tokens.spacing.sm, paddingVertical: tokens.spacing.md },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    minHeight: 52,
    paddingHorizontal: tokens.spacing.md,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.color.surface,
  },
  tabOn: { backgroundColor: tokens.color.primary },
  tabPressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  tabLabel: { flex: 1, color: tokens.color.primary },
  tabLabelOn: { color: '#FFFFFF' },
  languagePane: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md },
  scroll: { flex: 1, alignSelf: 'stretch' },
  content: { gap: tokens.spacing.sm, paddingVertical: tokens.spacing.md, maxWidth: 560, width: '100%', alignSelf: 'center' },
  installId: { writingDirection: 'ltr', marginTop: tokens.spacing.md },
});
