import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useSettingsStore } from '@/store/settings';
import { spacing } from '@/theme';

import { AppText } from './AppText';
import { ChoiceRow } from './ChoiceRow';

// When the one reminder of the day comes.
export function ReminderHour() {
  const { t } = useTranslation();
  const hour = useSettingsStore((s) => s.reminderHour);
  const setHour = useSettingsStore((s) => s.setReminderHour);
  return (
    <View style={{ gap: spacing.sm }}>
      <ChoiceRow options={[8, 10, 12, 15, 18]} value={hour} onChange={setHour} name={(h) => t('reminders.a11y', { hour: h })} />
      <AppText variant="secondary">{t('reminders.a11y', { hour })}</AppText>
    </View>
  );
}
