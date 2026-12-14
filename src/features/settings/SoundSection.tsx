import { StyleSheet, Switch, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { useLanguage } from '../../providers/LanguageProvider';
import { playSfx, useSoundSettings } from '../../services/sound';
import { tokens } from '../../theme/tokens';

/** Music and sound-effect switches (owner, BACKLOG #126). Narration is not affected by either. */
export function SoundSection() {
  const { t } = useLanguage();
  const { music, effects, setMusic, setEffects } = useSoundSettings();
  const rows = [
    { label: t('settings.music'), value: music, onChange: setMusic },
    {
      label: t('settings.effects'),
      value: effects,
      onChange: (on: boolean) => {
        setEffects(on);
        if (on) playSfx('tap'); // a little proof that effects are back on
      },
    },
  ];
  return (
    <View style={styles.section}>
      <AppText variant="title" bold>
        {t('settings.sounds')}
      </AppText>
      {rows.map((row) => (
        <View key={row.label} style={styles.row}>
          <AppText bold style={styles.label}>
            {row.label}
          </AppText>
          <Switch
            value={row.value}
            onValueChange={row.onChange}
            trackColor={{ true: tokens.color.primary, false: '#C9D6EE' }}
            thumbColor="#FFFFFF"
            accessibilityLabel={row.label}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.spacing.xs, marginTop: tokens.spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
    minHeight: 48,
    paddingHorizontal: tokens.spacing.md,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.color.surface,
  },
  label: { flex: 1 },
});
