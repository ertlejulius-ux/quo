import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import { deleteSchedule, fetchQuests, fetchSchedule, scheduleQuest, type ScheduleRow } from '@/api/admin';
import type { CityId } from '@/api/types';
import { AppText } from '@/components/AppText';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { EditorModal } from '@/components/admin/EditorModal';
import { type Field, todayString } from '@/components/admin/form';
import { useAdminQuery, useAdminRefresh, useOptions } from '@/components/admin/useAdmin';
import { useLanguage } from '@/hooks/queries';
import { useDebounced } from '@/hooks/useDebounced';
import { formatDate } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';

// Plan "quest of the day" for everybody (e.g. a special quest on New Year's Eve).
// Without a plan, every user gets a random quest that fits their courage level.
export default function AdminScheduleScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const schedule = useAdminQuery(['schedule'], () => fetchSchedule(todayString(-1)));
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim());
  const planned = (schedule.data ?? []).map((row) => row.quest_id);
  const plannedQuests = useAdminQuery(['quests', lang, 'planned', ...planned], () => fetchQuests(lang, { ids: planned }), planned.length > 0);
  const quests = useAdminQuery(['quests', lang, 'all', search, ''], () => fetchQuests(lang, { query: search }));
  const refresh = useAdminRefresh();
  const { cityOptions } = useOptions();
  const [adding, setAdding] = useState(false);

  const questTitle = (id: string) => plannedQuests.data?.find((q) => q.id === id)?.title ?? id.slice(0, 8);
  const slotOptions = (['main', 'easy', 'boss'] as const).map((s) => ({ value: s, label: t(`admin.schedule.slots.${s}`) }));

  const fields: Field[] = [
    { key: 'quest_date', label: t('admin.schedule.date'), type: 'date', required: true, hint: t('admin.schedule.dateHint') },
    { key: 'slot', label: t('admin.schedule.slot'), type: 'select', options: slotOptions },
    {
      key: 'quest_id',
      label: t('admin.schedule.quest'),
      type: 'select',
      options: (quests.data ?? []).filter((q) => q.active && !q.kind).map((q) => ({ value: q.id, label: [q.title, q.place, t(`tiers.${q.tier}`)].filter(Boolean).join(' · ') })),
    },
    { key: 'city_id', label: t('admin.city'), type: 'select', options: cityOptions, allowEmpty: true },
    { key: 'note', label: t('admin.schedule.note'), type: 'text' },
    { key: 'apply_now', label: t('admin.schedule.applyNow'), type: 'switch', hint: t('admin.schedule.applyNowHint') },
  ];

  function onDelete(row: ScheduleRow) {
    Alert.alert(t('admin.deleteConfirm'), questTitle(row.quest_id), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('admin.delete'),
        style: 'destructive',
        onPress: () => deleteSchedule(row.id).then(refresh).catch((e) => Alert.alert(errorMessage(e))),
      },
    ]);
  }

  return (
    <AdminScreen title={t('admin.menu.schedule')} onAdd={() => setAdding(true)} refreshing={schedule.isRefetching} onRefresh={() => schedule.refetch()}>
      <AppText variant="secondary">{t('admin.schedule.intro')}</AppText>
      <TextField label={t('admin.schedule.search')} value={query} onChangeText={setQuery} autoCapitalize="none" />
      {schedule.isPending ? (
        <LoadingView />
      ) : schedule.isError ? (
        <ErrorView error={schedule.error} onRetry={() => schedule.refetch()} />
      ) : schedule.data.length === 0 ? (
        <EmptyView title={t('admin.empty')} />
      ) : (
        schedule.data.map((row) => (
          <AdminRow
            key={row.id}
            title={questTitle(row.quest_id)}
            subtitle={[
              formatDate(new Date(`${row.quest_date}T12:00:00Z`), { weekday: 'short', day: 'numeric', month: 'short' }),
              t(`admin.schedule.slots.${row.slot}`),
              row.city_id ? t(`cities.${row.city_id}`) : t('challenges.everyone'),
            ].join(' · ')}
            meta={row.note}
            onPress={() => onDelete(row)}
          />
        ))
      )}
      <EditorModal
        visible={adding}
        title={t('admin.schedule.new')}
        fields={fields}
        initial={{ quest_date: todayString(1), slot: 'main', apply_now: false }}
        onSave={(p) => {
          if (!p.quest_id) throw new Error('QUEST_NOT_FOUND');
          return scheduleQuest(
            String(p.quest_date),
            p.slot as ScheduleRow['slot'],
            String(p.quest_id),
            (p.city_id as CityId | null) ?? null,
            (p.note as string | null) ?? null,
            !!p.apply_now,
          ).then(refresh);
        }}
        onClose={() => setAdding(false)}
      />
    </AdminScreen>
  );
}
