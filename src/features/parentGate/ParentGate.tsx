import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { useLanguage } from '../../providers/LanguageProvider';
import { tokens } from '../../theme/tokens';
import { isCorrect, makeChallenge } from './parentGateLogic';

/** "Ask a grown-up" check shown before parent-only areas (CLAUDE.md hard rule). */
export function ParentGate({ onPass }: { onPass: () => void }) {
  const { t, language } = useLanguage();
  const [challenge, setChallenge] = useState(() => makeChallenge());
  const [answer, setAnswer] = useState('');
  const [wrong, setWrong] = useState(false);
  const fmt = (n: number) => new Intl.NumberFormat(language).format(n);

  const submit = () => {
    if (isCorrect(challenge, answer)) {
      onPass();
      return;
    }
    setWrong(true);
    setAnswer('');
    setChallenge(makeChallenge());
  };

  return (
    <View style={styles.card}>
      <AppText bold>{t('parentGate.title')}</AppText>
      <AppText variant="caption" color="textMuted">
        {t('parentGate.question', { a: fmt(challenge.a), b: fmt(challenge.b) })}
      </AppText>
      <TextInput
        value={answer}
        onChangeText={(v) => {
          setAnswer(v);
          setWrong(false);
        }}
        keyboardType="number-pad"
        maxLength={3}
        accessibilityLabel={t('parentGate.answer')}
        placeholder={t('parentGate.answer')}
        placeholderTextColor={tokens.color.textMuted}
        onSubmitEditing={submit}
        style={styles.input}
      />
      {wrong && (
        <AppText variant="caption" color="danger">
          {t('parentGate.wrong')}
        </AppText>
      )}
      <Button label={t('parentGate.continue')} onPress={submit} disabled={answer.trim() === ''} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: tokens.spacing.sm,
    padding: tokens.spacing.md,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.color.surface,
    ...tokens.shadow.card,
  },
  input: {
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: tokens.color.border,
    borderRadius: tokens.radius.sm,
    paddingHorizontal: tokens.spacing.md,
    fontSize: tokens.fontSize.bodyLarge,
    color: tokens.color.text,
    textAlign: 'center',
    writingDirection: 'ltr',
  },
});
