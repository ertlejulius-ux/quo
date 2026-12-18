import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { TextField } from '@/components/TextField';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { useOnboardingStore } from '@/store/onboarding';

export default function NameScreen() {
  const { t } = useTranslation();
  const { goNext } = useOnboardingSteps();
  const displayName = useOnboardingStore((s) => s.displayName);
  const setDisplayName = useOnboardingStore((s) => s.setDisplayName);
  const ready = displayName.trim().length > 0;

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
        onSubmitEditing={() => ready && goNext('name')}
      />
    </OnboardingLayout>
  );
}
