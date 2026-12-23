import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { searchUsers } from '@/api/admin';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { useAdminQuery } from '@/components/admin/useAdmin';
import { formatNumber } from '@/i18n/format';

export default function AdminUsersScreen() {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const q = query.trim();
  const results = useAdminQuery(['users', q], () => searchUsers(q), q.length >= 2);

  return (
    <AdminScreen title={t('admin.menu.users')}>
      <TextField
        label={t('admin.users.search')}
        hint={t('admin.users.searchHint')}
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
      />
      {q.length < 2 ? null : results.isPending ? (
        <LoadingView />
      ) : results.isError ? (
        <ErrorView error={results.error} onRetry={() => results.refetch()} />
      ) : (results.data ?? []).length === 0 ? (
        <AppText variant="secondary">{t('friends.noResults')}</AppText>
      ) : (
        results.data!.map((u) => (
          <AdminRow
            key={u.id}
            title={`${u.display_name ?? '–'} (@${u.username ?? '–'})`}
            subtitle={[
              u.city_id ? t(`cities.${u.city_id}`) : null,
              `${formatNumber(u.xp_total)} XP`,
              t('admin.users.streak', { count: u.streak }),
              u.invite_code,
            ]
              .filter(Boolean)
              .join(' · ')}
            right={
              u.banned ? (
                <Chip label={t('admin.users.banned')} tone="clay" />
              ) : u.role ? (
                <Chip label={t(`admin.roles.${u.role}`)} tone="olive" />
              ) : undefined
            }
            onPress={() => router.push({ pathname: '/admin/user/[id]', params: { id: u.id } })}
          />
        ))
      )}
    </AdminScreen>
  );
}
