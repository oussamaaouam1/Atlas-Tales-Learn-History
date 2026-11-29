import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Icon } from '../../components/icons';
import { NATIVE_NAMES, type Language } from '../../i18n/languages';
import { useLanguage } from '../../providers/LanguageProvider';
import type { DownloadState } from '../../services/downloadManager';
import { tokens } from '../../theme/tokens';

interface LanguageDownloadModalProps {
  /** The language the reader just switched to (not downloaded yet), or null when hidden. */
  language: Language | null;
  /** A language already on the phone. */
  downloadedLanguage: Language | null;
  sizeLabel: string;
  isPro: boolean;
  online: boolean;
  state: DownloadState;
  onDownload: () => void;
  onSeePro: () => void;
  onClose: () => void;
}

/**
 * Small offer shown when the reader picks a story language that is not downloaded (owner, BACKLOG #52):
 * download its narration too, to listen without internet. Pro feature; needs a connection.
 * Drawn as an overlay inside the player, not a native Modal: opening a native Modal while the language
 * sheet's Modal is closing leaves an invisible layer that blocks all touches on iOS.
 */
export function LanguageDownloadModal(props: LanguageDownloadModalProps) {
  const { language, downloadedLanguage, sizeLabel, isPro, online, state, onDownload, onSeePro, onClose } = props;
  const { t } = useLanguage();
  if (!language) return null;
  const name = NATIVE_NAMES[language];
  const busy = state.state === 'downloading';

  return (
    <View style={styles.overlay}>
      <Pressable style={styles.scrim} onPress={busy ? undefined : onClose} accessibilityRole="button" accessibilityLabel={t('common.close')}>
        <Animated.View entering={FadeIn.duration(200)} style={styles.card} onStartShouldSetResponder={() => true}>
          <View style={styles.titleRow}>
            <Icon name="download" size={22} color={tokens.color.primary} />
            <AppText variant="title" bold style={styles.flex}>
              {t('offline.offerTitle', { language: name })}
            </AppText>
          </View>
          <AppText color="textMuted">
            {online
              ? t('offline.offerBody', { language: name, current: downloadedLanguage ? NATIVE_NAMES[downloadedLanguage] : '', size: sizeLabel })
              : t('offline.needInternet')}
          </AppText>
          {busy && (
            <View style={styles.track} accessibilityLabel={t('offline.downloading', { percent: state.percent })}>
              <View style={[styles.fill, { width: `${state.percent}%` }]} />
            </View>
          )}
          {state.state === 'error' && (
            <AppText variant="caption" color="danger">
              {t('offline.failed')}
            </AppText>
          )}
          <View style={styles.buttons}>
            {online && (isPro ? (
              <Button
                label={busy ? t('offline.downloading', { percent: state.percent }) : t('offline.download')}
                loading={false}
                disabled={busy}
                onPress={onDownload}
              />
            ) : (
              <Button label={t('offline.seePro')} onPress={onSeePro} />
            ))}
            <Button label={t('offline.notNow')} variant="ghost" onPress={onClose} />
          </View>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 20, elevation: 20 },
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: tokens.color.overlay },
  card: {
    width: '62%',
    maxWidth: 520,
    gap: tokens.spacing.sm,
    padding: tokens.spacing.lg,
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.color.surface,
    ...tokens.shadow.card,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm },
  flex: { flex: 1 },
  track: { height: 8, borderRadius: 4, backgroundColor: '#DCE7FB', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: tokens.color.primary },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm, marginTop: tokens.spacing.xs },
});
