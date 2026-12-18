import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { type AchievementRow, fetchAchievementsAdmin, upsertAchievement } from '@/api/admin';
import { AppText } from '@/components/AppText';
import { BADGE_ICONS, BadgeIcon } from '@/components/BadgeIcon';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { EditorModal } from '@/components/admin/EditorModal';
import { type Field, pickLang } from '@/components/admin/form';
import { useAdminQuery, useAdminRefresh, useOptions } from '@/components/admin/useAdmin';
import { makeStyles, radius, useColors } from '@/theme';

const KINDS = ['quests', 'streak', 'districts', 'level', 'invites', 'tier', 'friends', 'coop', 'xp'] as const;

// Badges: what you need for them and how much XP they give.
export default function AdminAchievementsScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const list = useAdminQuery(['achievements'], fetchAchievementsAdmin);
  const refresh = useAdminRefresh();
  const { tierOptions } = useOptions();
  const [editing, setEditing] = useState<AchievementRow | 'new' | null>(null);
  const current = editing && editing !== 'new' ? editing : null;

  const fields: Field[] = [
    { key: 'id', label: t('admin.badges.id'), type: 'text', required: true, hint: t('admin.badges.idHint') },
    { key: 'icon', label: t('admin.badges.icon'), type: 'select', options: Object.keys(BADGE_ICONS).map((k) => ({ value: k, label: k })) },
    { key: 'title', label: t('admin.ann.title'), type: 'localized', required: true },
    { key: 'description', label: t('admin.quests.description'), type: 'localized' },
    { key: 'kind', label: t('admin.badges.kind'), type: 'select', options: KINDS.map((k) => ({ value: k, label: t(`admin.badges.kinds.${k}`) })) },
    { key: 'threshold', label: t('admin.badges.threshold'), type: 'number', required: true },
    { key: 'tier', label: t('admin.badges.tier'), type: 'select', options: tierOptions, allowEmpty: true, hint: t('admin.badges.tierHint') },
    { key: 'reward_xp', label: t('admin.live.reward'), type: 'number' },
    { key: 'sort_order', label: t('admin.badges.order'), type: 'number' },
    { key: 'active', label: t('admin.active'), type: 'switch' },
  ];

  return (
    <AdminScreen title={t('admin.menu.achievements')} onAdd={() => setEditing('new')} refreshing={list.isRefetching} onRefresh={() => list.refetch()}>
      <AppText variant="secondary">{t('admin.badges.intro')}</AppText>
      {list.isPending ? (
        <LoadingView />
      ) : list.isError ? (
        <ErrorView error={list.error} onRetry={() => list.refetch()} />
      ) : (
        list.data.map((a) => (
          <AdminRow
            key={a.id}
            title={pickLang(a.title)}
            subtitle={`${t(`admin.badges.kinds.${a.kind as (typeof KINDS)[number]}`)} ≥ ${a.threshold}${a.tier ? ` (${t(`tiers.${a.tier}`)})` : ''} · ${a.reward_xp} XP`}
            meta={a.id}
            muted={!a.active}
            left={
              <View style={[styles.icon, !a.active && styles.iconOff]}>
                <BadgeIcon name={a.icon} size={20} color={colors.onAccent} />
              </View>
            }
            onPress={() => setEditing(a)}
          />
        ))
      )}
      <EditorModal
        visible={!!editing}
        title={current ? pickLang(current.title) : t('admin.badges.new')}
        fields={fields}
        readOnlyKeys={current ? ['id'] : []}
        initial={current ? { ...current } : { icon: 'award', kind: 'quests', threshold: 10, reward_xp: 20, sort_order: 100, active: true }}
        onSave={(p) => upsertAchievement(p).then(refresh)}
        onClose={() => setEditing(null)}
      />
    </AdminScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconOff: { backgroundColor: colors.muted },
}));
