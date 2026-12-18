import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { TextField } from '@/components/TextField';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { useInviteStore } from '@/store/invite';
import { useOnboardingStore } from '@/store/onboarding';

export default function InviteCodeScreen() {
  const { t } = useTranslation();
  const { goNext } = useOnboardingSteps();
  const pendingCode = useInviteStore((s) => s.pendingCode);
  const stored = useOnboardingStore((s) => s.inviteCode);
  const setInviteCode = useOnboardingStore((s) => s.setInviteCode);
  // A code from an invite link is already filled in.
  const value = stored || pendingCode || '';

  return (
    <OnboardingLayout
      step="invite"
      title={t('onboarding.invite.title')}
      subtitle={t('onboarding.invite.subtitle')}
      footer={
        value.trim() ? (
          <Button title={t('common.continue')} onPress={() => goNext('invite')} />
        ) : (
          <Button title={t('onboarding.invite.none')} variant="secondary" onPress={() => goNext('invite')} />
        )
      }
    >
      <TextField
        label={t('onboarding.invite.label')}
        value={value}
        onChangeText={setInviteCode}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={20}
      />
    </OnboardingLayout>
  );
}
