import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { InterestPills } from '@/components/InterestPills';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { onboardingSteps } from '@/lib/onboardingSteps';
import { useOnboardingStore } from '@/store/onboarding';

export default function InterestsScreen() {
  const { t } = useTranslation();
  const { interests, set } = useOnboardingStore();
  return (
    <OnboardingLayout
      step="interests"
      title={t('onboarding.interests.title')}
      subtitle={t('onboarding.interests.subtitle')}
      footer={
        <Button title={t(interests.length ? 'common.continue' : 'onboarding.interests.none')}
          variant={interests.length ? 'primary' : 'secondary'} onPress={() => onboardingSteps.goNext('interests')} />
      }
    >
      <InterestPills value={interests} onChange={(next) => set({ interests: next })} />
    </OnboardingLayout>
  );
}
