import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { type AdminQuest, fetchQuests, publishOuting, QUEST_LIMIT, setQuestActive, upsertQuest } from '@/api/admin';
import type { CityId } from '@/api/types';
import { AppText } from '@/components/AppText';
import { CityPicker } from '@/components/CityPicker';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { EditorModal } from '@/components/admin/EditorModal';
import type { Field } from '@/components/admin/form';
import { useAdminQuery, useAdminRefresh, useOptions } from '@/components/admin/useAdmin';
import { useLanguage } from '@/hooks/queries';
import { useDebounced } from '@/hooks/useDebounced';
import { formatNumber } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { spacing, useColors } from '@/theme';

type TierFilter = 'all' | 'main' | 'easy' | 'boss' | 'off';

// The quest catalogue: write new quests, change texts and XP, switch off,
// limit to a season (e.g. Christmas markets in December).
export default function AdminQuestsScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const lang = useLanguage();
  const refresh = useAdminRefresh();
  const { cityOptions, tierOptions } = useOptions();
  const [editing, setEditing] = useState<AdminQuest | 'new' | null>(null);
  const [filter, setFilter] = useState<TierFilter>('all');
  const [query, setQuery] = useState('');
  const [city, setCity] = useState<CityId | ''>('');
  const search = useDebounced(query.trim());
  const quests = useAdminQuery(['quests', lang, filter, search, city], () => fetchQuests(lang, { query: search, filter, city }));

  const fields: Field[] = [
    { key: 'slug', label: t('admin.quests.slug'), type: 'text', required: true, hint: t('admin.quests.slugHint') },
    { key: 'tier', label: t('admin.quests.tier'), type: 'select', options: tierOptions },
    { key: 'title', label: t('admin.quests.title'), type: 'localized', required: true },
    { key: 'description', label: t('admin.quests.description'), type: 'localized', multiline: true },
    { key: 'xp', label: t('admin.quests.xp'), type: 'number', hint: t('admin.quests.xpHint') },
    { key: 'duration_minutes', label: t('admin.quests.duration'), type: 'number' },
    { key: 'city_id', label: t('admin.city'), type: 'select', options: cityOptions, allowEmpty: true },
    { key: 'latitude', label: t('admin.quests.latitude'), type: 'number', decimal: true, hint: t('admin.quests.placeHint') },
    { key: 'longitude', label: t('admin.quests.longitude'), type: 'number', decimal: true },
    { key: 'radius_m', label: t('admin.quests.radius'), type: 'number' },
    { key: 'district_id', label: t('admin.quests.district'), type: 'text', hint: t('admin.quests.districtHint') },
    { key: 'weight', label: t('admin.quests.weight'), type: 'number', hint: t('admin.quests.weightHint') },
    { key: 'starts_on', label: t('admin.quests.startsOn'), type: 'date' },
    { key: 'ends_on', label: t('admin.quests.endsOn'), type: 'date', hint: t('admin.quests.seasonHint') },
    { key: 'kind', label: t('outings.category'), type: 'select', allowEmpty: true, hint: t('outings.adminNote'), options: [
      { value: 'campus', label: t('outings.campus') },
      { value: 'city_events', label: t('outings.city_events') },
      { value: 'weekend', label: t('outings.weekend') },
    ] },
    { key: 'place', label: t('outings.place'), type: 'text' },
    { key: 'partner', label: t('outings.partner'), type: 'text' },
    { key: 'source_url', label: t('outings.source'), type: 'url' },
    { key: 'starts_at', label: t('admin.startsAt'), type: 'datetime' },
    { key: 'ends_at', label: t('admin.endsAt'), type: 'datetime' },
    { key: 'active', label: t('admin.active'), type: 'switch' },
  ];

  async function toggle(q: AdminQuest, active: boolean) {
    try {
      if (q.kind) await publishOuting(q.id, active);
      else await setQuestActive(q.id, active);
      await refresh();
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }

  const list = quests.data ?? [];

  const current = editing && editing !== 'new' ? editing : null;
  const initial = current
    ? {
        ...current,
        title: Object.fromEntries(Object.entries(current.translations).map(([l, v]) => [l, v.title])),
        description: Object.fromEntries(Object.entries(current.translations).map(([l, v]) => [l, v.description])),
      }
    : { tier: 'explore', active: true, weight: 10 };

  return (
    <AdminScreen title={t('admin.menu.quests')} onAdd={() => setEditing('new')} refreshing={quests.isRefetching} onRefresh={() => quests.refetch()}>
      <SegmentedControl
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: t('admin.quests.filterAll') },
          { value: 'main', label: t('admin.quests.filterMain') },
          { value: 'easy', label: t('tiers.easy') },
          { value: 'boss', label: t('tiers.boss') },
          { value: 'off', label: t('admin.quests.filterOff') },
        ]}
      />
      <TextField label={t('admin.filter')} value={query} onChangeText={setQuery} autoCapitalize="none" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <AppText variant="secondary">{t('admin.city')}</AppText>
        <CityPicker compact clearable value={city} onChange={setCity} />
      </View>
      <AppText variant="label">{list.length >= QUEST_LIMIT ? t('admin.quests.limited', { count: QUEST_LIMIT }) : t('admin.quests.count', { count: list.length })}</AppText>
      {quests.isPending ? (
        <LoadingView />
      ) : quests.isError ? (
        <ErrorView error={quests.error} onRetry={() => quests.refetch()} />
      ) : (
        list.map((x) => (
          <AdminRow
            key={x.id}
            title={x.title ?? x.slug}
            subtitle={[
              x.kind ? t(`outings.${x.kind}`) : null,
              t(`tiers.${x.tier}`),
              `${x.xp} XP`,
              x.city_id ? t(`cities.${x.city_id}`) : t('challenges.everyone'),
              x.place,
              x.latitude ? t('quest.fixedPlace') : null,
              x.starts_on || x.ends_on ? `${x.starts_on ?? '…'} → ${x.ends_on ?? '…'}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            meta={t('admin.quests.stats', {
              week: formatNumber(x.completions_7d),
              total: formatNumber(x.completions_total),
              weight: x.weight,
            })}
            muted={!x.active}
            onPress={() => setEditing(x)}
            right={
              <Switch
                value={x.active}
                onValueChange={(v) => toggle(x, v)}
                trackColor={{ true: colors.accent, false: colors.line }}
                thumbColor={colors.surface}
                accessibilityLabel={x.slug}
              />
            }
          />
        ))
      )}
      <EditorModal
        visible={!!editing}
        title={current ? (current.title ?? current.slug) : t('admin.quests.new')}
        fields={fields}
        readOnlyKeys={current?.kind ? ['kind'] : []}
        initial={initial}
        note={t('admin.quests.note')}
        onSave={(p) => {
          const title = (p.title ?? {}) as Record<string, string>;
          const description = (p.description ?? {}) as Record<string, string>;
          const translations = Object.fromEntries(
            Object.keys(title).map((l) => [l, { title: title[l], description: description[l] ?? '' }]),
          );
          const { title: _title, description: _description, ...rest } = p;
          return upsertQuest({ ...rest, id: current?.id, translations }).then(refresh);
        }}
        onClose={() => setEditing(null)}
      />
    </AdminScreen>
  );
}
