import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { TextField } from '@/components/TextField';
import { featureFlags } from '@/config/featureFlags';
import { useFlag } from '@/store/remote';
import { isAppleSignInAvailable, isValidEmail, isValidPhone, lastCode, sendEmailCode, sendSmsCode, signInWithApple, signInWithGoogle } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';
import { goBack } from '@/lib/nav';

type Channel = 'email' | 'phone';
type Busy = null | 'apple' | 'google' | 'code';


export default function SignInScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const phoneLoginRemote = useFlag('phone_login');
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [channel, setChannel] = useState<Channel>('email');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    isAppleSignInAvailable().then(setAppleAvailable);
  }, []);

  // After a successful login the root layout switches screens automatically.
  async function run(kind: Busy, action: () => Promise<unknown>) {
    setError(null);
    setBusy(kind);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function onSendCode() {
    const valid = channel === 'email' ? isValidEmail(value) : isValidPhone(value);
    if (!valid) {
      setError(channel === 'email' ? t('signIn.invalidEmail') : t('signIn.invalidPhone'));
      return;
    }
    await run('code', async () => {
      const target = value.trim().toLowerCase();
      if (lastCode.target !== target || Date.now() - lastCode.at > 60_000) {
        if (channel === 'email') await sendEmailCode(value);
        else await sendSmsCode(value);
        Object.assign(lastCode, { target, at: Date.now() });
      }
      router.push({ pathname: '/verify', params: { channel, target: value.trim() } });
    });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.back}>
            <IconButton icon={<ArrowLeft size={24} color={colors.text} />} onPress={() => goBack()} accessibilityLabel={t('common.back')} />
          </View>
          <AppText variant="title" accessibilityRole="header">
            {t('signIn.title')}
          </AppText>
          <AppText variant="secondary">{t('signIn.subtitle')}</AppText>

          <View style={styles.providers}>
            {appleAvailable ? (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={radius.button}
                style={styles.appleButton}
                onPress={() => run('apple', signInWithApple)}
              />
            ) : null}
            <Button
              title={t('signIn.google')}
              variant="secondary"
              loading={busy === 'google'}
              disabled={busy !== null}
              onPress={() => run('google', signInWithGoogle)}
            />
          </View>

          <View style={styles.divider}>
            <View style={styles.line} />
            <AppText variant="label">{t('signIn.or')}</AppText>
            <View style={styles.line} />
          </View>

          {featureFlags.phoneLogin || phoneLoginRemote ? (
            <View style={styles.segment} accessibilityRole="tablist">
              {(['email', 'phone'] as const).map((c) => (
                <Button
                  key={c}
                  title={c === 'email' ? t('signIn.tabEmail') : t('signIn.tabPhone')}
                  variant={channel === c ? 'primary' : 'ghost'}
                  onPress={() => {
                    setChannel(c);
                    setValue('');
                    setError(null);
                  }}
                  style={styles.segmentButton}
                />
              ))}
            </View>
          ) : null}

          {channel === 'email' ? (
            <TextField
              label={t('signIn.emailLabel')}
              placeholder={t('signIn.emailPlaceholder')}
              value={value}
              onChangeText={setValue}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="send"
              onSubmitEditing={onSendCode}
              error={error}
            />
          ) : (
            <TextField
              label={t('signIn.phoneLabel')}
              placeholder="+43 660 1234567"
              hint={t('signIn.phoneHint')}
              value={value}
              onChangeText={setValue}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              error={error}
            />
          )}
        </ScrollView>
        <View style={styles.footer}>
          <Button
            title={t('signIn.sendCode')}
            onPress={onSendCode}
            loading={busy === 'code'}
            disabled={busy !== null || value.trim().length === 0}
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
    padding: layout.screenPadding,
    gap: spacing.md,
  },
  back: { alignSelf: 'flex-start' },
  providers: {
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  appleButton: {
    height: layout.buttonHeight,
    width: '100%',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginVertical: spacing.md,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: colors.line,
  },
  segment: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  segmentButton: {
    flex: 1,
    minHeight: layout.minTouchSize,
  },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.lg,
  },
}));
