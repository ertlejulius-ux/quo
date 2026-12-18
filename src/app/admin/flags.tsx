import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { deleteFlag, fetchFlags, type FlagRow, upsertFlag } from '@/api/admin';
import { AppText } from '@/components/AppText';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { EditorModal } from '@/components/admin/EditorModal';
import type { Field } from '@/components/admin/form';
import { useAdminQuery, useAdminRefresh } from '@/components/admin/useAdmin';
import { errorMessage } from '@/lib/errors';
import { useColors } from '@/theme';

// Switch features on and off without a release. Also: roll out to X % of
// users, only one city, only iOS/Android, only from app version Y.
export default function AdminFlagsScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const flags = useAdminQuery(['flags'], fetchFlags);
  const refresh = useAdminRefresh();
  const [editing, setEditing] = useState<FlagRow | 'new' | null>(null);

  const fields: Field[] = [
    ...(editing === 'new' ? [{ key: 'key', label: t('admin.flags.key'), type: 'text', required: true, hint: t('admin.flags.keyHint') } as Field] : []),
    { key: 'enabled', label: t('admin.flags.enabled'), type: 'switch' },
    { key: 'rollout_percent', label: t('admin.flags.rollout'), type: 'number', required: true, hint: t('admin.flags.rolloutHint') },
    { key: 'cities', label: t('admin.flags.cities'), type: 'list', hint: t('admin.flags.citiesHint') },
    { key: 'platforms', label: t('admin.flags.platforms'), type: 'list', hint: t('admin.flags.platformsHint') },
    { key: 'min_app_version', label: t('admin.flags.minVersion'), type: 'text', hint: t('admin.flags.minVersionHint') },
    { key: 'description', label: t('admin.config.description'), type: 'multiline' },
  ];

  async function toggle(flag: FlagRow, enabled: boolean) {
    try {
      await upsertFlag({ ...flag, enabled });
      await refresh();
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }

  const current = editing && editing !== 'new' ? editing : null;

  return (
    <AdminScreen title={t('admin.menu.flags')} onAdd={() => setEditing('new')} refreshing={flags.isRefetching} onRefresh={() => flags.refetch()}>
      <AppText variant="secondary">{t('admin.flags.intro')}</AppText>
      {flags.isPending ? (
        <LoadingView />
      ) : flags.isError ? (
        <ErrorView error={flags.error} onRetry={() => flags.refetch()} />
      ) : (
        flags.data.map((f) => {
          const limits = [
            f.rollout_percent < 100 ? `${f.rollout_percent} %` : null,
            f.cities?.length ? f.cities.join(', ') : null,
            f.platforms?.length ? f.platforms.join(', ') : null,
            f.min_app_version ? `≥ ${f.min_app_version}` : null,
          ].filter(Boolean);
          return (
            <AdminRow
              key={f.key}
              title={f.key}
              subtitle={f.description}
              meta={limits.length ? limits.join(' · ') : null}
              muted={!f.enabled}
              onPress={() => setEditing(f)}
              right={
                <View>
                  <Switch
                    value={f.enabled}
                    onValueChange={(v) => toggle(f, v)}
                    trackColor={{ true: colors.accent, false: colors.line }}
                    thumbColor={colors.surface}
                    accessibilityLabel={f.key}
                  />
                </View>
              }
            />
          );
        })
      )}
      <EditorModal
        visible={!!editing}
        title={current ? current.key : t('admin.flags.new')}
        fields={fields}
        initial={current ? { ...current } : { enabled: false, rollout_percent: 100 }}
        onSave={(p) =>
          upsertFlag({
            key: current ? current.key : String(p.key),
            enabled: !!p.enabled,
            rollout_percent: p.rollout_percent as number,
            cities: (p.cities as string[] | null) ?? null,
            platforms: (p.platforms as string[] | null) ?? null,
            min_app_version: (p.min_app_version as string | null) ?? null,
            description: (p.description as string | null) ?? null,
          }).then(refresh)
        }
        onDelete={current ? () => deleteFlag(current.key).then(refresh) : undefined}
        onClose={() => setEditing(null)}
      />
    </AdminScreen>
  );
}
