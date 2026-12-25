import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { collectNow, type EventSource, fetchEventSources, setEventSource } from '@/api/cityEvents';
import { fetchPendingEvents, reviewEvent } from '@/api/eventSubmissions';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { useAdminQuery } from '@/components/admin/useAdmin';
import { SettingsRow } from '@/components/SettingsRow';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { formatDate } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { spacing } from '@/theme';

// Events members suggested (nobody else sees them until someone here approves them) and the
// sources the server collects from.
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
      <AppText variant="heading" accessibilityRole="header">{t('admin.events.suggestions')}</AppText>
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
      <Sources />
    </AdminScreen>
  );
}

function Sources() {
  const { t } = useTranslation();
  const sources = useAdminQuery(['eventSources'], fetchEventSources);
  const [busy, setBusy] = useState<string | null>(null);

  async function run(id: string, action: () => Promise<unknown>) {
    setBusy(id);
    try { await action(); } catch (e) { Alert.alert(errorMessage(e)); }
    await sources.refetch();
    setBusy(null);
  }

  async function collect(source: EventSource) {
    const result = await collectNow(source.id);
    Alert.alert(source.name, result.error === 'NO_KEY' ? t('admin.events.noKey') : result.error
      ?? t(result.waiting ? 'admin.events.waiting' : 'admin.events.collected', { count: result.events ?? 0, waiting: result.waiting }));
  }

  if (!sources.data?.length) return sources.isError ? <ErrorView error={sources.error} onRetry={() => sources.refetch()} /> : null;
  return (
    <>
      <AppText variant="heading" accessibilityRole="header">{t('admin.events.sources')}</AppText>
      {sources.data.map((s) => (
        <Card key={s.id}>
          <SettingsRow label={s.name}
            description={`${t(`cities.${s.city_id}`, { defaultValue: s.city_id })} · ${s.ok_at
              ? t('admin.events.count', { count: s.event_count ?? 0, when: formatDate(new Date(s.ok_at), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) })
              : t('admin.events.never')}`}
            value={s.enabled} disabled={busy !== null} onValueChange={(on) => void run(s.id, () => setEventSource(s.id, on))} />
          {s.error ? <AppText variant="secondary">{s.error === 'NO_KEY' ? t('admin.events.noKey') : s.error}</AppText> : null}
          {s.enabled ? <Button title={t('admin.events.collect')} variant="secondary" loading={busy === s.id} disabled={busy !== null} onPress={() => void run(s.id, () => collect(s))} /> : null}
        </Card>
      ))}
    </>
  );
}
