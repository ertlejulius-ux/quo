import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Screen } from '@/components/Screen';
import { formatDate, formatNumber } from '@/i18n/format';

// For now this only shows that date and number formats follow the language.
export default function ProfileScreen() {
  const { t } = useTranslation();
  return (
    <Screen title={t('profile.title')} subtitle={t('profile.subtitle')}>
      <AppText variant="bodyStrong">{t('profile.xpTotal', { xp: formatNumber(1250) })}</AppText>
      <AppText variant="secondary">
        {t('profile.memberSince', { date: formatDate(new Date()) })}
      </AppText>
    </Screen>
  );
}
