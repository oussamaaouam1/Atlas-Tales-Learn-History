import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { useLanguage } from '../../providers/LanguageProvider';
import { LEVEL_MAX, LEVEL_MIN, playSfx, useSoundSettings } from '../../services/sound';
import { tokens } from '../../theme/tokens';

/**
 * Music and sound-effect switches (owner, BACKLOG #126) with a quieter/louder level for each (#131).
 * Narration is not affected. All drawn in code: no slider library needed.
 */
export function SoundSection() {
  const { t } = useLanguage();
  const sound = useSoundSettings();
  const rows = [
    {
      key: 'music',
      label: t('settings.music'),
      on: sound.music,
      setOn: sound.setMusic,
      level: sound.musicLevel,
      setLevel: sound.setMusicLevel,
    },
    {
      key: 'effects',
      label: t('settings.effects'),
      on: sound.effects,
      setOn: (on: boolean) => {
        sound.setEffects(on);
        if (on) playSfx('tap'); // a little proof that effects are back on
      },
      level: sound.effectsLevel,
      // Play a sample at the new level so the family hears the change.
      setLevel: (level: number) => {
        sound.setEffectsLevel(level);
        playSfx('tap');
      },
    },
  ];
  return (
    <View style={styles.section}>
      <AppText variant="title" bold>
        {t('settings.sounds')}
      </AppText>
      {rows.map((row) => (
        <View key={row.key} style={styles.card}>
          <View style={styles.row}>
            <AppText bold style={styles.label}>
              {row.label}
            </AppText>
            <Switch
              value={row.on}
              onValueChange={row.setOn}
              trackColor={{ true: tokens.color.primary, false: '#C9D6EE' }}
              thumbColor="#FFFFFF"
              accessibilityLabel={row.label}
            />
          </View>
          <LevelControl label={row.label} level={row.level} enabled={row.on} onChange={row.setLevel} />
        </View>
      ))}
    </View>
  );
}

function LevelControl({ label, level, enabled, onChange }: { label: string; level: number; enabled: boolean; onChange: (level: number) => void }) {
  const { t, language } = useLanguage();
  const format = new Intl.NumberFormat(language);
  const change = (by: number) => {
    const next = Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, level + by));
    if (next !== level) onChange(next);
  };
  const steps = Array.from({ length: LEVEL_MAX }, (_, i) => i + 1);
  return (
    <View style={[styles.levelRow, !enabled && styles.disabled]} pointerEvents={enabled ? 'auto' : 'none'}>
      <StepButton text="−" label={`${label}: ${t('settings.quieter')}`} disabled={!enabled || level <= LEVEL_MIN} onPress={() => change(-1)} />
      <View
        style={styles.bars}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: LEVEL_MIN, max: LEVEL_MAX, now: level, text: t('settings.level', { n: format.format(level), max: format.format(LEVEL_MAX) }) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => change(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        {steps.map((step) => (
          <Pressable
            key={step}
            onPress={() => onChange(step)}
            hitSlop={{ top: 12, bottom: 12 }}
            style={[styles.bar, { height: 8 + step * 2.2 }, step <= level && styles.barOn]}
            importantForAccessibility="no"
          />
        ))}
      </View>
      <StepButton text="+" label={`${label}: ${t('settings.louder')}`} disabled={!enabled || level >= LEVEL_MAX} onPress={() => change(1)} />
    </View>
  );
}

function StepButton({ text, label, disabled, onPress }: { text: string; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.step, disabled && styles.stepDisabled, pressed && styles.stepPressed]}
    >
      <AppText bold color="textOnPrimary" style={styles.stepText}>
        {text}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.spacing.xs, marginTop: tokens.spacing.md },
  card: {
    gap: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.sm,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.color.surface,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md, minHeight: 40 },
  label: { flex: 1 },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md },
  disabled: { opacity: 0.4 },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 32, gap: 4 },
  bar: { flex: 1, borderRadius: 3, backgroundColor: '#DCE5F5' },
  barOn: { backgroundColor: tokens.color.primary },
  step: {
    width: 40,
    height: 40,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.color.primary,
  },
  stepDisabled: { backgroundColor: '#B9C6DE' },
  stepPressed: { opacity: 0.8, transform: [{ scale: 0.94 }] },
  stepText: { fontSize: 22, lineHeight: 26 },
});
