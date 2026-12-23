import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fetchReports, type ReportGroup, resolveReports } from '@/api/admin';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { ProofPhoto } from '@/components/ProofPhoto';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { useAdminQuery, useAdminRefresh } from '@/components/admin/useAdmin';
import { formatPostTime } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { spacing } from '@/theme';

type Status = 'open' | 'resolved' | 'dismissed';

// Reported photos, comments and users. Reported content is hidden right away;
// here a moderator decides: remove for good, or show again.
export default function ReportsScreen() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<Status>('open');
  const reports = useAdminQuery(['reports', status], () => fetchReports(status));
  const refresh = useAdminRefresh();
  const [busy, setBusy] = useState<string | null>(null);

  async function act(group: ReportGroup, action: 'dismiss' | 'remove', banDays?: number) {
    setBusy(group.target_id + action + (banDays ?? ''));
    try {
      await resolveReports(group.target_type, group.target_id, action, banDays);
      await refresh();
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  function confirmBan(group: ReportGroup) {
    Alert.alert(t('admin.reports.banTitle'), t('admin.reports.banText'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('admin.reports.ban7'), onPress: () => act(group, 'remove', 7) },
      { text: t('admin.reports.ban30'), onPress: () => act(group, 'remove', 30) },
      { text: t('admin.reports.banForever'), style: 'destructive', onPress: () => act(group, 'remove', 0) },
    ]);
  }

  return (
    <AdminScreen title={t('admin.menu.reports')} refreshing={reports.isRefetching} onRefresh={() => reports.refetch()}>
      <SegmentedControl
        value={status}
        onChange={setStatus}
        options={[
          { value: 'open', label: t('admin.reports.open') },
          { value: 'resolved', label: t('admin.reports.resolved') },
          { value: 'dismissed', label: t('admin.reports.dismissed') },
        ]}
      />
      {reports.isPending ? (
        <LoadingView />
      ) : reports.isError ? (
        <ErrorView error={reports.error} onRetry={() => reports.refetch()} />
      ) : reports.data.length === 0 ? (
        <EmptyView title={t('admin.reports.empty')} />
      ) : (
        reports.data.map((g) => (
          <Card key={`${g.target_type}-${g.target_id}`}>
            <View style={styles.chips}>
              <Chip label={t(`admin.reports.type.${g.target_type}`)} tone="olive" />
              <Chip label={t('admin.reports.count', { count: g.report_count })} tone="clay" />
              {g.reasons.map((r) => (
                <Chip key={r} label={t(`report.reasons.${r}`)} tone="outline" />
              ))}
            </View>
            <AppText variant="label">{formatPostTime(g.first_reported)}</AppText>

            {!g.preview ? (
              <AppText variant="secondary">{t('admin.reports.deleted')}</AppText>
            ) : (
              <>
                <AppText variant="bodyStrong">
                  {g.preview.display_name} (@{g.preview.username})
                </AppText>
                {g.target_type === 'completion' && g.preview.photo_back_path && g.preview.photo_front_path ? (
                  <>
                    <AppText variant="body">{g.preview.quest_title}</AppText>
                    {g.preview.note ? <AppText variant="body">“{g.preview.note}”</AppText> : null}
                    <ProofPhoto
                      backPath={g.preview.photo_back_path}
                      frontPath={g.preview.photo_front_path}
                      questTitle={g.preview.quest_title ?? ''}
                    />
                  </>
                ) : null}
                {g.target_type === 'comment' ? <AppText variant="body">“{g.preview.body}”</AppText> : null}
                {g.preview.moderation_status ? (
                  <AppText variant="label">
                    {t('admin.reports.status', { status: g.preview.moderation_status })}
                  </AppText>
                ) : null}
              </>
            )}
            {g.latest_note ? <AppText variant="secondary">{g.latest_note}</AppText> : null}

            {status === 'open' ? (
              <View style={styles.actions}>
                <Button
                  title={t('admin.reports.remove')}
                  variant="danger"
                  onPress={() => act(g, 'remove')}
                  loading={busy === g.target_id + 'remove'}
                />
                <Button
                  title={t('admin.reports.removeAndBan')}
                  variant="danger"
                  onPress={() => confirmBan(g)}
                  disabled={!g.preview}
                />
                <Button
                  title={t('admin.reports.dismiss')}
                  variant="secondary"
                  onPress={() => act(g, 'dismiss')}
                  loading={busy === g.target_id + 'dismiss'}
                />
              </View>
            ) : null}
            {g.preview ? (
              <Button
                title={t('admin.reports.openUser')}
                variant="ghost"
                onPress={() => router.push({ pathname: '/admin/user/[id]', params: { id: g.preview!.user_id } })}
              />
            ) : null}
          </Card>
        ))
      )}
    </AdminScreen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { gap: spacing.sm },
});
