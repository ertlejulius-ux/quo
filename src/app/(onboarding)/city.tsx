import { useTranslation } from 'react-i18next';

import type { CityId } from '@/api/types';
import { Button } from '@/components/Button';
import { ChoiceCard } from '@/components/ChoiceCard';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { useOnboardingStore } from '@/store/onboarding';

const CITIES: CityId[] = ['vienna', 'graz'];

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
      {CITIES.map((city) => (
        <ChoiceCard
          key={city}
          title={t(`cities.${city}`)}
          selected={cityId === city}
          onPress={() => setCityId(city)}
        />
      ))}
    </OnboardingLayout>
  );
}
