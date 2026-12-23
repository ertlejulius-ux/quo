import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { GoalPicker } from '@/components/GoalPicker';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { TimeWheel } from '@/components/TimeWheel';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { useOnboardingStore } from '@/store/onboarding';

// How long one quest unlocks, and how many quests a week.
export default function TimeScreen() {
  const { t } = useTranslation();
  const { goNext } = useOnboardingSteps();
  const { minutes, setMinutes, weeklyGoal, setWeeklyGoal } = useOnboardingStore();
  return (
    <OnboardingLayout
      step="time"
      title={t('onboarding.time.title')}
      subtitle={t('onboarding.time.subtitle')}
      footer={<Button title={t('common.continue')} onPress={() => goNext('time')} />}
    >
      <TimeWheel value={minutes} onChange={setMinutes} />
      <AppText variant="heading" accessibilityRole="header">{t('rules.goalTitle')}</AppText>
      <GoalPicker value={weeklyGoal} onChange={setWeeklyGoal} />
      <AppText variant="secondary">{weeklyGoal === 7 ? t('rules.goalNone') : t('rules.goalText', { count: 7 - weeklyGoal })}</AppText>
    </OnboardingLayout>
  );
}
