import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { InterestPills } from '@/components/InterestPills';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { useOnboardingStore } from '@/store/onboarding';

export default function InterestsScreen() {
  const { t } = useTranslation();
  const { goNext } = useOnboardingSteps();
  const interests = useOnboardingStore((s) => s.interests);
  const setInterests = useOnboardingStore((s) => s.setInterests);
  return (
    <OnboardingLayout
      step="interests"
      title={t('onboarding.interests.title')}
      subtitle={t('onboarding.interests.subtitle')}
      footer={
        <Button title={t(interests.length ? 'common.continue' : 'onboarding.interests.none')}
          variant={interests.length ? 'primary' : 'secondary'} onPress={() => goNext('interests')} />
      }
    >
      <InterestPills value={interests} onChange={setInterests} />
    </OnboardingLayout>
  );
}
