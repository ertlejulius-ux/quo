import { useTranslation } from 'react-i18next';

import { CityPicker } from '@/components/CityPicker';
import { Button } from '@/components/Button';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { useOnboardingStore } from '@/store/onboarding';

export default function CityScreen() {
  const { t } = useTranslation();
  const { goNext } = useOnboardingSteps();
  const cityId = useOnboardingStore((s) => s.cityId);
  const setCityId = useOnboardingStore((s) => s.setCityId);

  return (
    <OnboardingLayout
      step="city"
      title={t('city.title')}
      subtitle={t('city.subtitle')}
      footer={<Button title={t('common.continue')} onPress={() => goNext('city')} disabled={cityId === null} />}
    >
      <CityPicker value={cityId} onChange={setCityId} />
    </OnboardingLayout>
  );
}
