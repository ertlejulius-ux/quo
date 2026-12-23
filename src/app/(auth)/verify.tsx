import { useLocalSearchParams } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { TextField } from '@/components/TextField';
import { sendEmailCode, sendSmsCode, verifyEmailCode, verifySmsCode } from '@/lib/auth';
import { errorMessage, getErrorCode } from '@/lib/errors';
import { layout, makeStyles, spacing, useColors } from '@/theme';
import { goBack } from '@/lib/nav';

const RESEND_SECONDS = 30;

export default function VerifyScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { channel, target } = useLocalSearchParams<{ channel: 'email' | 'phone'; target: string }>();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const codeValid = /^\d{6,10}$/.test(code.trim());

  async function onVerify() {
    if (!codeValid) return;
    setBusy(true);
    setError(null);
    try {
      if (channel === 'phone') await verifySmsCode(target, code);
      else await verifyEmailCode(target, code);
      // Success: the root layout notices the new login and moves on.
    } catch (e) {
      setError(getErrorCode(e) === 'NETWORK' ? errorMessage(e) : t('verify.wrongCode'));
    } finally {
      setBusy(false);
    }
  }

  async function onResend() {
    setError(null);
    try {
      if (channel === 'phone') await sendSmsCode(target);
      else await sendEmailCode(target);
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.content}>
          <View style={styles.back}>
            <IconButton icon={<ArrowLeft size={24} color={colors.text} />} onPress={() => goBack()} accessibilityLabel={t('common.back')} />
          </View>
          <AppText variant="title" accessibilityRole="header">
            {t('verify.title')}
          </AppText>
          <AppText variant="secondary">
            {channel === 'phone'
              ? t('verify.subtitlePhone', { target })
              : t('verify.subtitleEmail', { target })}
          </AppText>
          <TextField
            label={t('verify.codeLabel')}
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete={channel === 'phone' ? 'sms-otp' : 'one-time-code'}
            maxLength={10}
            autoFocus
            error={error}
            onSubmitEditing={onVerify}
            style={styles.codeInput}
          />
          <Button
            title={
              cooldown > 0 ? t('verify.resendIn', { seconds: cooldown }) : t('verify.resend')
            }
            variant="ghost"
            disabled={cooldown > 0}
            onPress={onResend}
          />
        </View>
        <View style={styles.footer}>
          <Button
            title={t('verify.submit')}
            onPress={onVerify}
            loading={busy}
            disabled={!codeValid}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: {
    flex: 1,
    padding: layout.screenPadding,
    gap: spacing.md,
  },
  back: { alignSelf: 'flex-start' },
  codeInput: {
    fontSize: 24,
    letterSpacing: 8,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.lg,
  },
}));
