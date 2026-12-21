import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';

import { CityCalendar } from '@/components/CityCalendar';
import { Outings } from '@/components/Outings';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useToday } from '@/hooks/queries';

export default function EventsScreen() {
  const { t } = useTranslation();
  const today = useToday();
  const client = useQueryClient();
  return (
    <Screen title={t('tabs.events')} onRefresh={() => Promise.all([client.invalidateQueries({ queryKey: ['calendar'] }), today.refetch(), client.invalidateQueries({ queryKey: ['outings'] })])}>
      <CityCalendar>
      {today.isPending ? <LoadingView /> : today.isError ? (
        <ErrorView error={today.error} onRetry={() => today.refetch()} />
      ) : <Outings day={today.data.date} dailyDone={today.data.completed_slot !== null} />}
      </CityCalendar>
    </Screen>
  );
}
