import { BellRing } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { requestNotificationPermission } from '@/lib/notifications';
import { useSettingsStore } from '@/store/settings';
import { makeStyles, spacing, useColors } from '@/theme';

export default function RemindersScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { goNext } = useOnboardingSteps();
  const setRemindersEnabled = useSettingsStore((s) => s.setRemindersEnabled);
  const [result, setResult] = useState<'unknown' | 'granted' | 'denied'>('unknown');

  async function onAllow() {
    const granted = await requestNotificationPermission();
    setResult(granted ? 'granted' : 'denied');
    setRemindersEnabled(granted);
    goNext('reminders');
  }

  return (
    <OnboardingLayout
      step="reminders"
      title={t('onboarding.reminders.title')}
      subtitle={t('onboarding.reminders.subtitle')}
      footer={
        <>
          <Button title={t('onboarding.reminders.allow')} onPress={onAllow} />
          <Button
            title={t('onboarding.skip')}
            variant="ghost"
            onPress={() => {
              setRemindersEnabled(false);
              goNext('reminders');
            }}
          />
        </>
      }
    >
      <View style={styles.icon}>
        <BellRing size={40} color={colors.accent} />
      </View>
      {result === 'denied' ? <AppText variant="secondary">{t('city.notificationsDenied')}</AppText> : null}
    </OnboardingLayout>
  );
}

const useStyles = makeStyles(() => ({
  icon: { alignSelf: 'center', paddingVertical: spacing.xl },
}));
