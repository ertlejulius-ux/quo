import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/Screen';

export default function FriendsScreen() {
  const { t } = useTranslation();
  return <Screen title={t('friends.title')} subtitle={t('friends.subtitle')} />;
}
