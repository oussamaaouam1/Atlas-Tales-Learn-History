import { useFocusEffect } from '@react-navigation/native';
import { Image } from 'expo-image';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Icon } from '../../components/icons';
import { NATIVE_NAMES } from '../../i18n/languages';
import { useLanguage } from '../../providers/LanguageProvider';
import { resetDownload } from '../../services/downloadManager';
import { deleteDownload, listDownloads, totalDownloadBytes, type DownloadManifest } from '../../services/offline';
import { setDevPro, useIsPro } from '../../services/pro';
import { tokens } from '../../theme/tokens';
import { formatBytes } from '../offline/offlineLogic';

/** Downloads manager (BUILD_GUIDE §7.3): list, size, play offline, delete. */
export function DownloadsSection({ onPlay }: { onPlay: (slug: string) => void }) {
  const { t, language } = useLanguage();
  const isPro = useIsPro();
  const [items, setItems] = useState<DownloadManifest[]>([]);

  const refresh = useCallback(() => {
    void listDownloads().then(setItems);
  }, []);
  useFocusEffect(refresh);

  // Everything on the phone: shared art plus each language's narration.
  const total = items.length ? totalDownloadBytes() : 0;

  return (
    <View style={styles.section}>
      <AppText variant="title" bold>
        {t('offline.downloads')}
      </AppText>
      {items.length === 0 ? (
        <AppText variant="caption" color="textMuted">
          {t('offline.empty')}
        </AppText>
      ) : (
        <>
          <AppText variant="caption" color="textMuted">
            {t('offline.total', { count: new Intl.NumberFormat(language).format(items.length), size: formatBytes(total, language) })}
          </AppText>
          {items.map((d) => (
            <View key={`${d.storyId}-${d.language}`} style={styles.row}>
              <Image source={{ uri: d.data.story.coverImageUrl }} style={styles.cover} contentFit="cover" accessibilityIgnoresInvertColors />
              <View style={styles.texts}>
                <AppText bold numberOfLines={1}>
                  {d.title[language] ?? d.slug}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  {NATIVE_NAMES[d.language]} · {formatBytes(d.bytes, language)}
                </AppText>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={t('offline.play')} onPress={() => onPlay(d.slug)} style={[styles.icon, styles.play]} hitSlop={6}>
                <Icon name="play" size={18} color="#FFFFFF" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('offline.delete')}
                onPress={() => {
                  deleteDownload(d.storyId, d.language);
                  resetDownload(d.slug, d.language);
                  refresh();
                }}
                style={styles.icon}
                hitSlop={6}
              >
                <Icon name="trash" size={18} color={tokens.color.danger} />
              </Pressable>
            </View>
          ))}
        </>
      )}
      {__DEV__ && (
        // Placeholder until Phase 7 (RevenueCat): lets the owner test Pro-only downloads.
        <View style={styles.devRow}>
          <AppText variant="caption" style={styles.texts}>
            {t('offline.devPro')}
          </AppText>
          <Switch value={isPro} onValueChange={(v) => void setDevPro(v)} trackColor={{ true: tokens.color.pro, false: '#C9D6EE' }} thumbColor="#FFFFFF" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.spacing.sm, marginTop: tokens.spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    padding: tokens.spacing.sm,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.color.surface,
    ...tokens.shadow.card,
  },
  cover: { width: 56, height: 35, borderRadius: tokens.radius.sm, backgroundColor: tokens.color.surfaceMuted },
  texts: { flex: 1 },
  icon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: tokens.color.surfaceMuted },
  play: { backgroundColor: tokens.color.primary },
  devRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    padding: tokens.spacing.sm,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: tokens.color.pro,
  },
});
