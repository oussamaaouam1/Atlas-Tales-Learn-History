import { StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { useLanguage } from '../../providers/LanguageProvider';
import { tokens } from '../../theme/tokens';
import type { StoryBadge } from './storyBadge';

const LOOK = {
  completed: { color: tokens.color.success, mark: '✓', key: 'map.completed' },
  early: { color: tokens.color.pro, mark: '◆', key: 'map.early' },
  new: { color: tokens.color.secondary, mark: '★', key: 'map.new' },
} as const;

/** Story card badge (design Round 2: New, Early access, Completed): a mark and a word, never colour alone. */
export function StoryBadgePill({ badge }: { badge: StoryBadge }) {
  const { t } = useLanguage();
  if (!badge) return null;
  const look = LOOK[badge];
  return (
    <View style={[styles.pill, { backgroundColor: look.color }]}>
      <AppText variant="caption" bold color="textOnPrimary">
        {look.mark} {t(look.key)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 10, borderRadius: tokens.radius.pill },
});
