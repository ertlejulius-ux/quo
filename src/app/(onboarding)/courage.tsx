import { useTranslation } from 'react-i18next';

import type { CourageLevel } from '@/api/types';
import { Button } from '@/components/Button';
import { ChoiceCard } from '@/components/ChoiceCard';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { useOnboardingStore } from '@/store/onboarding';

const LEVELS: CourageLevel[] = [1, 2, 3];

export default function CourageScreen() {
  const { t } = useTranslation();
  const { goNext } = useOnboardingSteps();
  const courageLevel = useOnboardingStore((s) => s.courageLevel);
  const setCourageLevel = useOnboardingStore((s) => s.setCourageLevel);

  return (
    <OnboardingLayout
      step="courage"
      title={t('courage.title')}
      subtitle={t('courage.subtitle')}
      footer={
        <Button
          title={t('common.continue')}
          onPress={() => goNext('courage')}
          disabled={courageLevel === null}
        />
      }
    >
      {LEVELS.map((level) => (
        <ChoiceCard
          key={level}
          badge={t('courage.levelBadge', { level })}
          title={t(`courage.level${level}.title`)}
          description={t(`courage.level${level}.description`)}
          selected={courageLevel === level}
          onPress={() => setCourageLevel(level)}
        />
      ))}
    </OnboardingLayout>
  );
}
