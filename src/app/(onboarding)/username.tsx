import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isUsernameAvailable } from '@/api/profile';
import { Button } from '@/components/Button';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { TextField } from '@/components/TextField';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { useOnboardingStore } from '@/store/onboarding';

const USERNAME_PATTERN = /^[a-z0-9_.]{3,20}$/;

export default function UsernameScreen() {
  const { t } = useTranslation();
  const { goNext } = useOnboardingSteps();
  const displayName = useOnboardingStore((s) => s.displayName);
  const username = useOnboardingStore((s) => s.username);
  const setUsername = useOnboardingStore((s) => s.setUsername);

  // Check the username while typing (with a short pause, to save requests).
  const normalized = username.trim().toLowerCase();
  const formatOk = USERNAME_PATTERN.test(normalized);
  const [checked, setChecked] = useState<{ name: string; free: boolean } | null>(null);
  useEffect(() => {
    if (!formatOk) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const free = await isUsernameAvailable(normalized);
        if (!cancelled) setChecked({ name: normalized, free });
      } catch {
        // ignore: we check again on the next change
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [normalized, formatOk]);

  const state: 'idle' | 'checking' | 'free' | 'taken' | 'invalid' = !normalized
    ? 'idle'
    : !formatOk
      ? 'invalid'
      : checked?.name !== normalized
        ? 'checking'
        : checked.free
          ? 'free'
          : 'taken';

  if (!displayName.trim()) return <Redirect href="/name" />;

  const message =
    state === 'taken'
      ? t('profileSetup.usernameTaken')
      : state === 'invalid'
        ? t('profileSetup.usernameInvalid')
        : null;

  return (
    <OnboardingLayout
      step="username"
      title={t('onboarding.username.title')}
      subtitle={t('onboarding.username.subtitle')}
      footer={<Button title={t('common.continue')} onPress={() => goNext('username')} disabled={state !== 'free'} />}
    >
      <TextField
        label={t('profileSetup.username')}
        value={username}
        onChangeText={(v) => setUsername(v.toLowerCase().replace(/\s/g, ''))}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        hint={state === 'free' ? t('profileSetup.usernameFree') : t('profileSetup.usernameHint')}
        error={message}
      />
    </OnboardingLayout>
  );
}
