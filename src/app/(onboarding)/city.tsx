import { useTranslation } from 'react-i18next';

import { CityPicker } from '@/components/CityPicker';
import { Button } from '@/components/Button';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { onboardingSteps } from '@/lib/onboardingSteps';
import { useOnboardingStore } from '@/store/onboarding';

export default function CityScreen() {
  const { t } = useTranslation();
  const { cityId, set } = useOnboardingStore();

  return (
    <OnboardingLayout
      step="city"
      title={t('city.title')}
      subtitle={t('city.subtitle')}
      footer={<Button title={t('common.continue')} onPress={() => onboardingSteps.goNext('city')} disabled={cityId === null} />}
    >
      <CityPicker value={cityId} onChange={(next) => set({ cityId: next })} />
    </OnboardingLayout>
  );
}
