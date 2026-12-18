import { useTranslation } from 'react-i18next';

import { fetchAuditLog } from '@/api/admin';
import { AppText } from '@/components/AppText';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { useAdminQuery } from '@/components/admin/useAdmin';
import { formatPostTime } from '@/i18n/format';

// Who changed what and when (last 200 actions).
export default function AdminAuditScreen() {
  const { t } = useTranslation();
  const log = useAdminQuery(['audit'], fetchAuditLog);

  return (
    <AdminScreen title={t('admin.menu.audit')} refreshing={log.isRefetching} onRefresh={() => log.refetch()}>
      <AppText variant="secondary">{t('admin.audit.intro')}</AppText>
      {log.isPending ? (
        <LoadingView />
      ) : log.isError ? (
        <ErrorView error={log.error} onRetry={() => log.refetch()} />
      ) : (
        log.data.map((row) => (
          <AdminRow
            key={row.id}
            title={row.action}
            subtitle={row.target}
            meta={`${formatPostTime(row.created_at)} · ${row.admin_id?.slice(0, 8) ?? '–'} · ${JSON.stringify(row.details).slice(0, 140)}`}
          />
        ))
      )}
    </AdminScreen>
  );
}
