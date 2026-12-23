import { View } from 'react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { requestNotificationPermission } from '@/lib/notifications';
import { useSettingsStore } from '@/store/settings';
import { makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { ReminderHour } from './ReminderHour';

// Asked once, after the first quest, when it is clear what the reminder is for.
// Later it can be changed in the settings.
export function ReminderOffer() {
  const styles = useStyles();
  const { t } = useTranslation();
  const asked = useSettingsStore((s) => s.remindersAsked);
  const enabled = useSettingsStore((s) => s.remindersEnabled);
  const setAsked = useSettingsStore((s) => s.setRemindersAsked);
  const setEnabled = useSettingsStore((s) => s.setRemindersEnabled);
  const [busy, setBusy] = useState(false);
  if (asked || enabled) return null;

  async function onAllow() {
    setBusy(true);
    try {
      const granted = await requestNotificationPermission();
      setEnabled(granted); // the Today screen schedules them
    } catch {
      // Not possible on this device: the settings stay the way to try again.
    } finally {
      setBusy(false);
      setAsked();
    }
  }

  return (
    <View style={styles.box}>
      <AppText variant="bodyStrong">{t('onboarding.reminders.title')}</AppText>
      <AppText variant="secondary">{t('onboarding.reminders.subtitle')}</AppText>
      <ReminderHour />
      <Button title={t('onboarding.reminders.allow')} variant="secondary" loading={busy} onPress={onAllow} />
      <Button title={t('onboarding.reminders.notNow')} variant="ghost" disabled={busy} onPress={setAsked} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  box: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.surface },
}));
