import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fetchPendingEvents, reviewEvent } from '@/api/eventSubmissions';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { useAdminQuery } from '@/components/admin/useAdmin';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { formatDate } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { spacing } from '@/theme';

// Events members suggested. Nobody else sees them until someone here approves them.
export default function AdminEventsScreen() {
  const { t } = useTranslation();
  const pending = useAdminQuery(['pendingEvents'], fetchPendingEvents);
  const [busy, setBusy] = useState<string | null>(null);

  async function decide(id: string, approve: boolean) {
    setBusy(id + approve);
    try {
      await reviewEvent(id, approve);
      await pending.refetch();
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <AdminScreen title={t('admin.menu.events')} refreshing={pending.isRefetching} onRefresh={() => pending.refetch()}>
      {pending.isLoading ? <LoadingView /> : pending.isError ? <ErrorView error={pending.error} onRetry={() => pending.refetch()} />
        : !pending.data?.length ? <EmptyView title={t('admin.events.empty')} /> : pending.data.map((e) => (
          <Card key={e.id}>
            <AppText variant="label">{t(`cities.${e.city_id}`, { defaultValue: e.city_id })} · {t(`calendar.filter.${e.kind}`)}</AppText>
            <AppText variant="bodyStrong">{e.title}</AppText>
            <AppText variant="secondary">
              {formatDate(new Date(e.starts_at), { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Vienna' })}
              {e.place ? ` · ${e.place}` : ''}
            </AppText>
            {e.url ? <AppText variant="secondary" selectable numberOfLines={2}>{e.url}</AppText> : null}
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button style={{ flex: 1 }} title={t('admin.events.approve')} loading={busy === e.id + true} onPress={() => decide(e.id, true)} />
              <Button style={{ flex: 1 }} variant="secondary" title={t('admin.events.reject')} loading={busy === e.id + false} onPress={() => decide(e.id, false)} />
            </View>
          </Card>
        ))}
    </AdminScreen>
  );
}
