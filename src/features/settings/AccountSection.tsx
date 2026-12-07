import { useAction, useMutation, useQuery } from 'convex/react';
import { useState } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';

import { api } from '../../../convex/_generated/api';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { useLanguage } from '../../providers/LanguageProvider';
import { useSession } from '../../providers/SessionProvider';
import { tokens } from '../../theme/tokens';
import { ParentGate } from '../parentGate/ParentGate';
import { accountErrorKey, type AccountErrorKey } from './accountErrors';

type Step = { kind: 'email' } | { kind: 'code'; email: string } | { kind: 'deleteCode' };

/** Family account (BUILD_GUIDE §7.8): optional parent sign-in by email code, sign out, delete account. Behind the parent gate. */
export function AccountSection() {
  const { t, language } = useLanguage();
  const { installToken } = useSession();
  const [unlocked, setUnlocked] = useState(false);
  const account = useQuery(api.auth.account, installToken && unlocked ? { installToken } : 'skip');
  const requestCode = useAction(api.auth.requestEmailCode);
  const verifyCode = useMutation(api.auth.verifyEmailCode);
  const signOut = useMutation(api.auth.signOut);
  const deleteAccount = useMutation(api.auth.deleteAccount);

  const [step, setStep] = useState<Step>({ kind: 'email' });
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AccountErrorKey | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(accountErrorKey(e));
    } finally {
      setBusy(false);
    }
  };

  const sendCode = (to: string, next: Step) =>
    run(async () => {
      if (!installToken) return;
      await requestCode({ installToken, email: to, locale: language });
      setCode('');
      setStep(next);
    });

  return (
    <View style={styles.section}>
      <AppText variant="title" bold>
        {t('account.title')}
      </AppText>
      {!unlocked ? (
        <ParentGate onPass={() => setUnlocked(true)} />
      ) : account === undefined ? (
        <AppText variant="caption" color="textMuted">
          …
        </AppText>
      ) : account.signedIn ? (
        <View style={styles.card}>
          <AppText>{t('account.signedInAs')}</AppText>
          <AppText bold selectable style={styles.ltr}>
            {account.email}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {t('account.synced')}
          </AppText>
          {step.kind === 'deleteCode' ? (
            <>
              <AppText variant="caption">{t('account.deleteCodeSent', { email: account.email })}</AppText>
              <CodeInput value={code} onChange={setCode} label={t('account.code')} />
              <Button
                label={t('account.deleteConfirm')}
                loading={busy}
                disabled={code.trim().length !== 6}
                onPress={() =>
                  void run(async () => {
                    if (!installToken) return;
                    const result = await deleteAccount({ installToken, code });
                    if (!result.ok) {
                      setError(result.reason);
                      return;
                    }
                    setStep({ kind: 'email' });
                    Alert.alert(t('account.deleted'));
                  })
                }
              />
              <Button label={t('account.cancel')} variant="ghost" onPress={() => setStep({ kind: 'email' })} />
            </>
          ) : (
            <>
              <Button
                label={t('account.signOut')}
                variant="secondary"
                loading={busy}
                onPress={() =>
                  void run(async () => {
                    if (installToken) await signOut({ installToken });
                  })
                }
              />
              <Button
                label={t('account.delete')}
                variant="ghost"
                onPress={() =>
                  Alert.alert(t('account.deleteTitle'), t('account.deleteWarning'), [
                    { text: t('account.cancel'), style: 'cancel' },
                    { text: t('account.deleteSendCode'), style: 'destructive', onPress: () => void sendCode(account.email, { kind: 'deleteCode' }) },
                  ])
                }
              />
            </>
          )}
        </View>
      ) : (
        <View style={styles.card}>
          <AppText variant="caption" color="textMuted">
            {t('account.why')}
          </AppText>
          {step.kind === 'code' ? (
            <>
              <AppText variant="caption">{t('account.codeSent', { email: step.email })}</AppText>
              <CodeInput value={code} onChange={setCode} label={t('account.code')} />
              <Button
                label={t('account.signIn')}
                loading={busy}
                disabled={code.trim().length !== 6}
                onPress={() =>
                  void run(async () => {
                    if (!installToken) return;
                    const result = await verifyCode({ installToken, email: step.email, code });
                    if (!result.ok) setError(result.reason);
                    else setStep({ kind: 'email' });
                  })
                }
              />
              <Button label={t('account.changeEmail')} variant="ghost" onPress={() => setStep({ kind: 'email' })} />
            </>
          ) : (
            <>
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                accessibilityLabel={t('account.email')}
                placeholder={t('account.email')}
                placeholderTextColor={tokens.color.textMuted}
                style={[styles.input, styles.ltr]}
              />
              <Button label={t('account.sendCode')} loading={busy} disabled={email.trim() === ''} onPress={() => void sendCode(email, { kind: 'code', email: email.trim() })} />
            </>
          )}
        </View>
      )}
      {error && (
        <AppText variant="caption" color="danger">
          {t(`account.errors.${error}`)}
        </AppText>
      )}
    </View>
  );
}

function CodeInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <TextInput
      value={value}
      onChangeText={(v) => onChange(v.replace(/[^0-9٠-٩]/g, '').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)))}
      keyboardType="number-pad"
      textContentType="oneTimeCode"
      autoComplete="one-time-code"
      maxLength={6}
      accessibilityLabel={label}
      placeholder="••••••"
      placeholderTextColor={tokens.color.textMuted}
      style={[styles.input, styles.code]}
    />
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.spacing.sm, marginTop: tokens.spacing.md },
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
    fontSize: tokens.fontSize.body,
    color: tokens.color.text,
  },
  // Emails and codes always read left-to-right, also in Arabic.
  ltr: { writingDirection: 'ltr' },
  code: { fontSize: tokens.fontSize.title, letterSpacing: 8, textAlign: 'center', writingDirection: 'ltr' },
});
