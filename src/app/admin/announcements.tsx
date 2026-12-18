import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { type AnnouncementRow, deleteAnnouncement, fetchAnnouncements, upsertAnnouncement } from '@/api/admin';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { EditorModal } from '@/components/admin/EditorModal';
import { type Field, pickLang, toLocalDateTime } from '@/components/admin/form';
import { useAdminQuery, useAdminRefresh, useOptions } from '@/components/admin/useAdmin';

function isLive(a: AnnouncementRow) {
  const now = Date.now();
  return a.active && new Date(a.starts_at).getTime() <= now && (!a.ends_at || new Date(a.ends_at).getTime() > now);
}

// Banners on the Today screen: events, news, warnings.
export default function AdminAnnouncementsScreen() {
  const { t } = useTranslation();
  const list = useAdminQuery(['announcements'], fetchAnnouncements);
  const refresh = useAdminRefresh();
  const { cityOptions } = useOptions();
  const [editing, setEditing] = useState<AnnouncementRow | 'new' | null>(null);

  const fields: Field[] = [
    { key: 'title', label: t('admin.ann.title'), type: 'localized', required: true },
    { key: 'body', label: t('admin.ann.body'), type: 'localized', multiline: true },
    {
      key: 'style',
      label: t('admin.ann.style'),
      type: 'select',
      options: (['info', 'event', 'warning', 'celebration'] as const).map((s) => ({ value: s, label: t(`admin.ann.styles.${s}`) })),
    },
    { key: 'cta_label', label: t('admin.ann.ctaLabel'), type: 'localized' },
    { key: 'cta_url', label: t('admin.ann.ctaUrl'), type: 'url', hint: t('admin.ann.ctaUrlHint') },
    { key: 'city_id', label: t('admin.city'), type: 'select', options: cityOptions, allowEmpty: true },
    { key: 'platforms', label: t('admin.flags.platforms'), type: 'list', hint: t('admin.flags.platformsHint') },
    { key: 'starts_at', label: t('admin.startsAt'), type: 'datetime' },
    { key: 'ends_at', label: t('admin.endsAt'), type: 'datetime' },
    { key: 'priority', label: t('admin.ann.priority'), type: 'number', hint: t('admin.ann.priorityHint') },
    { key: 'dismissible', label: t('admin.ann.dismissible'), type: 'switch' },
    { key: 'active', label: t('admin.active'), type: 'switch' },
  ];

  const current = editing && editing !== 'new' ? editing : null;

  return (
    <AdminScreen title={t('admin.menu.announcements')} onAdd={() => setEditing('new')} refreshing={list.isRefetching} onRefresh={() => list.refetch()}>
      <AppText variant="secondary">{t('admin.ann.intro')}</AppText>
      {list.isPending ? (
        <LoadingView />
      ) : list.isError ? (
        <ErrorView error={list.error} onRetry={() => list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyView title={t('admin.empty')} />
      ) : (
        list.data.map((a) => {
          const live = isLive(a);
          return (
            <AdminRow
              key={a.id}
              title={pickLang(a.title)}
              subtitle={pickLang(a.body)}
              meta={[
                t(`admin.ann.styles.${a.style}`),
                a.city_id ? t(`cities.${a.city_id}`) : t('challenges.everyone'),
                `${toLocalDateTime(a.starts_at)} → ${a.ends_at ? toLocalDateTime(a.ends_at) : '∞'}`,
              ].join(' · ')}
              muted={!live}
              right={live ? <Chip label={t('admin.liveNow')} tone="olive" /> : undefined}
              onPress={() => setEditing(a)}
            />
          );
        })
      )}
      <EditorModal
        visible={!!editing}
        title={current ? pickLang(current.title) : t('admin.ann.new')}
        fields={fields}
        initial={current ? { ...current } : { style: 'info', dismissible: true, active: true, priority: 0 }}
        onSave={(p) => upsertAnnouncement({ ...p, id: current?.id }).then(refresh)}
        onDelete={current ? () => deleteAnnouncement(current.id).then(refresh) : undefined}
        onClose={() => setEditing(null)}
      />
    </AdminScreen>
  );
}
