import { useEffect, useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { isUsernameAvailable } from '@/api/profile';
import { Button } from '@/components/Button';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { TextField } from '@/components/TextField';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { useOnboardingStore } from '@/store/onboarding';

const USERNAME_PATTERN = /^[a-z0-9_.]{3,20}$/;

// First name and username on one page.
export default function NameScreen() {
  const { t } = useTranslation();
  const { goNext } = useOnboardingSteps();
  const displayName = useOnboardingStore((s) => s.displayName);
  const setDisplayName = useOnboardingStore((s) => s.setDisplayName);
  const username = useOnboardingStore((s) => s.username);
  const setUsername = useOnboardingStore((s) => s.setUsername);
  const second = useRef<TextInputInstance>(null);

  // Check the username while typing (with a short pause, to save requests).
  const wanted = username.trim().toLowerCase();
  const formatOk = USERNAME_PATTERN.test(wanted);
  const [checked, setChecked] = useState<{ name: string; free: boolean } | null>(null);
  useEffect(() => {
    if (!formatOk) return;
    let gone = false;
    const timer = setTimeout(async () => {
      try {
        const free = await isUsernameAvailable(wanted);
        if (!gone) setChecked({ name: wanted, free });
      } catch {
        // ignore: we check again on the next change
      }
    }, 400);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [wanted, formatOk]);

  const known = checked?.name === wanted ? checked.free : null;
  const error = wanted && !formatOk ? t('profileSetup.usernameInvalid') : known === false ? t('profileSetup.usernameTaken') : null;
  const ready = displayName.trim().length > 0 && formatOk && known === true;

  return (
    <OnboardingLayout
      step="name"
      title={t('onboarding.name.title')}
      subtitle={t('onboarding.name.subtitle')}
      footer={<Button title={t('common.continue')} onPress={() => goNext('name')} disabled={!ready} />}
    >
      <TextField
        label={t('profileSetup.displayName')}
        value={displayName}
        onChangeText={setDisplayName}
        maxLength={40}
        autoFocus
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => second.current?.focus()}
      />
      <TextField
        ref={second}
        label={t('profileSetup.username')}
        value={username}
        onChangeText={(v) => setUsername(v.toLowerCase().replace(/\s/g, ''))}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        hint={known ? t('profileSetup.usernameFree') : t('profileSetup.usernameHint')}
        error={error}
      />
    </OnboardingLayout>
  );
}
