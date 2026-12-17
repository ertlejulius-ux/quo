import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/Screen';

export default function TodayScreen() {
  const { t } = useTranslation();
  return <Screen title={t('today.title')} subtitle={t('today.subtitle')} />;
}
