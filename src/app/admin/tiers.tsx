import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { fetchTiers, type TierRow, updateTier } from '@/api/admin';
import { AppText } from '@/components/AppText';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { EditorModal } from '@/components/admin/EditorModal';
import type { Field } from '@/components/admin/form';
import { useAdminQuery, useAdminRefresh } from '@/components/admin/useAdmin';

// Game balance: base XP and stat points per difficulty.
export default function AdminTiersScreen() {
  const { t } = useTranslation();
  const tiers = useAdminQuery(['tiers'], fetchTiers);
  const refresh = useAdminRefresh();
  const [editing, setEditing] = useState<TierRow | null>(null);

  const fields: Field[] = [
    { key: 'default_xp', label: t('admin.tiers.xp'), type: 'number', required: true },
    { key: 'stat_courage', label: t('stats.courage'), type: 'number', required: true },
    { key: 'stat_curiosity', label: t('stats.curiosity'), type: 'number', required: true },
    { key: 'stat_social', label: t('stats.social'), type: 'number', required: true },
    { key: 'stat_explorer', label: t('stats.explorer'), type: 'number', required: true },
    { key: 'apply_to_quests', label: t('admin.tiers.apply'), type: 'switch', hint: t('admin.tiers.applyHint') },
  ];

  return (
    <AdminScreen title={t('admin.menu.tiers')} refreshing={tiers.isRefetching} onRefresh={() => tiers.refetch()}>
      <AppText variant="secondary">{t('admin.tiers.intro')}</AppText>
      {tiers.isPending ? (
        <LoadingView />
      ) : tiers.isError ? (
        <ErrorView error={tiers.error} onRetry={() => tiers.refetch()} />
      ) : (
        tiers.data.map((x) => (
          <AdminRow
            key={x.id}
            title={`${t(`tiers.${x.id}`)} · ${x.default_xp} XP`}
            subtitle={[
              `${t('stats.courage')} +${x.stat_courage}`,
              `${t('stats.curiosity')} +${x.stat_curiosity}`,
              `${t('stats.social')} +${x.stat_social}`,
              `${t('stats.explorer')} +${x.stat_explorer}`,
            ].join(' · ')}
            onPress={() => setEditing(x)}
          />
        ))
      )}
      <EditorModal
        visible={!!editing}
        title={editing ? t(`tiers.${editing.id}`) : ''}
        fields={fields}
        initial={editing ? { ...editing, apply_to_quests: false } : null}
        onSave={(p) =>
          updateTier(
            editing!.id,
            p.default_xp as number,
            {
              courage: p.stat_courage as number,
              curiosity: p.stat_curiosity as number,
              social: p.stat_social as number,
              explorer: p.stat_explorer as number,
            },
            !!p.apply_to_quests,
          ).then(refresh)
        }
        onClose={() => setEditing(null)}
      />
    </AdminScreen>
  );
}
