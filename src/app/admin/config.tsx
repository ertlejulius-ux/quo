import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { type ConfigRow, deleteConfig, fetchConfig, setConfig } from '@/api/admin';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { EditorModal } from '@/components/admin/EditorModal';
import type { Field } from '@/components/admin/form';
import { useAdminQuery, useAdminRefresh } from '@/components/admin/useAdmin';

// All numbers and settings of the game: XP, rewards, reminder times,
// store links, maintenance mode, minimum app version ... (JSON values).
export default function AdminConfigScreen() {
  const { t } = useTranslation();
  const config = useAdminQuery(['config'], fetchConfig);
  const refresh = useAdminRefresh();
  const [editing, setEditing] = useState<ConfigRow | 'new' | null>(null);
  const [filter, setFilter] = useState('');

  const fields: Field[] = [
    ...(editing === 'new' ? [{ key: 'key', label: t('admin.config.key'), type: 'text', required: true } as Field] : []),
    { key: 'value', label: t('admin.config.value'), type: 'json', hint: t('admin.config.valueHint') },
    { key: 'description', label: t('admin.config.description'), type: 'multiline' },
    { key: 'is_public', label: t('admin.config.public'), type: 'switch', hint: t('admin.config.publicHint') },
  ];

  const rows = (config.data ?? []).filter((r) => !filter || r.key.includes(filter.trim().toLowerCase()));
  const current = editing && editing !== 'new' ? editing : null;

  return (
    <AdminScreen
      title={t('admin.menu.config')}
      onAdd={() => setEditing('new')}
      refreshing={config.isRefetching}
      onRefresh={() => config.refetch()}
    >
      <AppText variant="secondary">{t('admin.config.intro')}</AppText>
      <TextField label={t('admin.filter')} value={filter} onChangeText={setFilter} autoCapitalize="none" />
      {config.isPending ? (
        <LoadingView />
      ) : config.isError ? (
        <ErrorView error={config.error} onRetry={() => config.refetch()} />
      ) : (
        rows.map((r) => (
          <AdminRow
            key={r.key}
            title={r.key}
            subtitle={JSON.stringify(r.value)}
            meta={r.description}
            right={!r.is_public ? <Chip label={t('admin.config.serverOnly')} tone="outline" /> : undefined}
            onPress={() => setEditing(r)}
          />
        ))
      )}
      <EditorModal
        visible={!!editing}
        title={current ? current.key : t('admin.config.new')}
        fields={fields}
        initial={current ? { ...current } : { value: '', is_public: true }}
        onSave={(p) =>
          setConfig(
            current ? current.key : String(p.key),
            p.value,
            (p.description as string | null) ?? null,
            p.is_public as boolean,
          ).then(refresh)
        }
        onDelete={current ? () => deleteConfig(current.key).then(refresh) : undefined}
        onClose={() => setEditing(null)}
      />
    </AdminScreen>
  );
}
