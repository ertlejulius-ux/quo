import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { adjustXp, banUser, fetchUser, grantFreezes, setRole, unbanUser } from '@/api/admin';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { ProofPhoto } from '@/components/ProofPhoto';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { EditorModal } from '@/components/admin/EditorModal';
import type { Field } from '@/components/admin/form';
import { useAdminQuery, useAdminRefresh } from '@/components/admin/useAdmin';
import { formatDate, formatNumber, formatPostTime } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { useStaffRole } from '@/store/remote';
import { useUserId } from '@/store/session';
import { spacing } from '@/theme';

type Dialog = null | 'xp' | 'freezes' | 'ban';

export default function AdminUserScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const myId = useUserId();
  const role = useStaffRole();
  const user = useAdminQuery(['user', id], () => fetchUser(id));
  const refresh = useAdminRefresh();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [showPhotos, setShowPhotos] = useState(false);

  if (user.isPending) {
    return (
      <AdminScreen title="">
        <LoadingView />
      </AdminScreen>
    );
  }
  if (user.isError) {
    return (
      <AdminScreen title="">
        <ErrorView error={user.error} onRetry={() => user.refetch()} />
      </AdminScreen>
    );
  }

  const u = user.data;
  const isAdmin = role === 'admin';
  const isMe = u.id === myId;

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
      await refresh();
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }

  function onRole() {
    Alert.alert(t('admin.users.roleTitle'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('admin.roles.none'), onPress: () => run(() => setRole(u.id, 'none')) },
      { text: t('admin.roles.moderator'), onPress: () => run(() => setRole(u.id, 'moderator')) },
      { text: t('admin.roles.admin'), onPress: () => run(() => setRole(u.id, 'admin')) },
    ]);
  }

  const xpFields: Field[] = [
    { key: 'amount', label: t('admin.users.xpAmount'), type: 'number', required: true, hint: t('admin.users.xpAmountHint') },
    { key: 'reason', label: t('admin.users.reason'), type: 'text', required: true },
  ];
  const freezeFields: Field[] = [
    { key: 'count', label: t('admin.users.freezeCount'), type: 'number', required: true, hint: t('admin.users.freezeHint') },
  ];
  const banFields: Field[] = [
    { key: 'days', label: t('admin.users.banDays'), type: 'number', hint: t('admin.users.banDaysHint') },
    { key: 'reason', label: t('admin.users.reason'), type: 'text' },
    { key: 'remove_content', label: t('admin.users.removeContent'), type: 'switch', hint: t('admin.users.removeContentHint') },
  ];

  return (
    <AdminScreen title={u.display_name ?? u.username} refreshing={user.isRefetching} onRefresh={() => user.refetch()}>
      <View style={styles.identity}>
        <Avatar name={u.display_name ?? '?'} path={u.avatar_path} size={64} />
        <View style={styles.flex}>
          <AppText variant="heading">{u.display_name}</AppText>
          <AppText variant="secondary">@{u.username}</AppText>
          <AppText variant="label">
            {u.city_id ? `${t(`cities.${u.city_id}`)} · ` : ''}
            {formatDate(new Date(u.created_at), { dateStyle: 'medium' })}
          </AppText>
        </View>
      </View>
      <View style={styles.chips}>
        {u.role ? <Chip label={t(`admin.roles.${u.role}`)} tone="olive" /> : null}
        {u.ban ? <Chip label={t('admin.users.banned')} tone="clay" /> : null}
        {!u.onboarding_completed_at ? <Chip label={t('admin.users.noOnboarding')} tone="outline" /> : null}
        <Chip label={`ID ${u.id.slice(0, 8)}`} tone="outline" />
      </View>

      {u.ban ? (
        <Card>
          <AppText variant="bodyStrong">
            {u.ban.banned_until
              ? t('admin.users.bannedUntil', { date: formatDate(new Date(u.ban.banned_until), { dateStyle: 'medium' }) })
              : t('admin.users.bannedForever')}
          </AppText>
          {u.ban.reason ? <AppText variant="secondary">{u.ban.reason}</AppText> : null}
          <Button title={t('admin.users.unban')} variant="secondary" onPress={() => run(() => unbanUser(u.id))} />
        </Card>
      ) : null}

      <Card>
        <Stat label={t('profile.level')} value={`${u.level} · ${formatNumber(u.xp_total)} XP`} />
        <Stat label={t('profile.streak')} value={`${u.current_streak} (${t('admin.users.best', { count: u.longest_streak })})`} />
        <Stat label={t('admin.users.freezes')} value={String(u.streak_freezes)} />
        <Stat label={t('userProfile.quests')} value={formatNumber(u.quests_count)} />
        <Stat label={t('admin.users.friends')} value={formatNumber(u.friends_count)} />
        <Stat label={t('admin.users.invited')} value={formatNumber(u.invited_count)} />
        <Stat label={t('admin.users.invitedBy')} value={u.invited_by ? `@${u.invited_by.username}` : '–'} />
        <Stat label={t('admin.users.inviteCode')} value={u.invite_code} />
        <Stat label={t('admin.users.reportsAgainst')} value={formatNumber(u.reports_against)} />
      </Card>

      {isAdmin ? (
        <View style={styles.actions}>
          <Button title={t('admin.users.adjustXp')} variant="secondary" onPress={() => setDialog('xp')} />
          <Button title={t('admin.users.giveFreezes')} variant="secondary" onPress={() => setDialog('freezes')} />
          {!isMe ? <Button title={t('admin.users.changeRole')} variant="secondary" onPress={onRole} /> : null}
        </View>
      ) : null}
      {!u.ban && !isMe ? (
        <Button title={t('admin.users.ban')} variant="danger" onPress={() => setDialog('ban')} />
      ) : null}

      <Card>
        <AppText variant="heading">{t('admin.users.recent')}</AppText>
        {u.recent.length === 0 ? <AppText variant="secondary">–</AppText> : null}
        {u.recent.map((c) => (
          <View key={c.id} style={styles.recent}>
            <View style={styles.between}>
              <AppText variant="bodyStrong" style={styles.flex}>
                {c.quest_title}
              </AppText>
              <AppText variant="label">+{c.xp_awarded} XP</AppText>
            </View>
            <AppText variant="label">
              {formatPostTime(c.created_at)} · {c.moderation_status}
            </AppText>
            {showPhotos && c.photo_back_path && c.photo_front_path ? (
              <ProofPhoto backPath={c.photo_back_path} frontPath={c.photo_front_path} questTitle={c.quest_title} />
            ) : null}
          </View>
        ))}
        {showPhotos ? <AppText variant="label">{t('admin.users.photosReported')}</AppText> : null}
        {u.recent.length > 0 ? (
          <Button
            title={showPhotos ? t('admin.users.hidePhotos') : t('admin.users.showPhotos')}
            variant="ghost"
            onPress={() => setShowPhotos((v) => !v)}
          />
        ) : null}
      </Card>

      <Card>
        <AppText variant="heading">{t('admin.users.xpLog')}</AppText>
        {u.xp_log.map((e, i) => (
          <View key={i} style={styles.between}>
            <AppText variant="body" style={styles.flex} numberOfLines={1}>
              {t(`admin.xpSource.${e.source}`, { defaultValue: e.source })}
              {e.note ? ` · ${e.note}` : ''}
            </AppText>
            <AppText variant="bodyStrong">{e.amount > 0 ? `+${e.amount}` : e.amount}</AppText>
          </View>
        ))}
      </Card>

      <Button title={t('admin.users.openProfile')} variant="ghost" onPress={() => router.push({ pathname: '/user/[id]', params: { id: u.id } })} />

      <EditorModal
        visible={dialog === 'xp'}
        title={t('admin.users.adjustXp')}
        fields={xpFields}
        initial={null}
        onSave={(p) => adjustXp(u.id, p.amount as number, p.reason as string).then(refresh)}
        onClose={() => setDialog(null)}
      />
      <EditorModal
        visible={dialog === 'freezes'}
        title={t('admin.users.giveFreezes')}
        fields={freezeFields}
        initial={{ count: 1 }}
        onSave={(p) => grantFreezes(u.id, p.count as number).then(refresh)}
        onClose={() => setDialog(null)}
      />
      <EditorModal
        visible={dialog === 'ban'}
        title={t('admin.users.ban')}
        fields={banFields}
        initial={{ days: 7, remove_content: false }}
        onSave={(p) =>
          banUser(u.id, p.days ? (p.days as number) : null, (p.reason as string) ?? '', !!p.remove_content).then(refresh)
        }
        onClose={() => setDialog(null)}
      />
    </AdminScreen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.between}>
      <AppText variant="body">{label}</AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { gap: spacing.sm },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  recent: { gap: spacing.xs, paddingVertical: spacing.xs },
});
