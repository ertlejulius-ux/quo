import { router } from 'expo-router';
import { Bell, BellRing } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { CityId } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ChoiceCard } from '@/components/ChoiceCard';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { requestNotificationPermission } from '@/lib/notifications';
import { useOnboardingStore } from '@/store/onboarding';
import { useSettingsStore } from '@/store/settings';
import { makeStyles, spacing, useColors } from '@/theme';

const CITIES: CityId[] = ['vienna', 'graz'];

export default function CityScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const cityId = useOnboardingStore((s) => s.cityId);
  const setCityId = useOnboardingStore((s) => s.setCityId);
  const setRemindersEnabled = useSettingsStore((s) => s.setRemindersEnabled);
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');

  async function onAllowNotifications() {
    const granted = await requestNotificationPermission();
    setPermission(granted ? 'granted' : 'denied');
    setRemindersEnabled(granted);
  }

  return (
    <OnboardingLayout
      step={3}
      totalSteps={4}
      title={t('city.title')}
      subtitle={t('city.subtitle')}
      footer={
        <Button
          title={t('common.continue')}
          onPress={() => router.push('/profile-setup')}
          disabled={cityId === null}
        />
      }
    >
      {CITIES.map((city) => (
        <ChoiceCard
          key={city}
          title={t(`cities.${city}`)}
          selected={cityId === city}
          onPress={() => setCityId(city)}
        />
      ))}

      <Card style={styles.notifications}>
        <View style={styles.row}>
          {permission === 'granted' ? (
            <BellRing size={22} color={colors.accent} />
          ) : (
            <Bell size={22} color={colors.text} />
          )}
          <AppText variant="bodyStrong" style={styles.flex}>
            {t('city.notificationsTitle')}
          </AppText>
        </View>
        <AppText variant="secondary">{t('city.notificationsText')}</AppText>
        {permission === 'granted' ? (
          <AppText variant="bodyStrong" style={styles.granted}>
            {t('city.notificationsOn')}
          </AppText>
        ) : permission === 'denied' ? (
          <AppText variant="secondary">{t('city.notificationsDenied')}</AppText>
        ) : (
          <Button title={t('city.notificationsAllow')} variant="secondary" onPress={onAllowNotifications} />
        )}
      </Card>
    </OnboardingLayout>
  );
}

const useStyles = makeStyles((colors) => ({
  notifications: {
    marginTop: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  granted: { color: colors.accent },
}));
