import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Flame, Lock, MoreHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { respondFriendRequest, sendFriendRequest } from '@/api/social';
import type { StatName } from '@/api/types';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { BadgeIcon } from '@/components/BadgeIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { IconButton } from '@/components/IconButton';
import { StatBar } from '@/components/StatBar';
import { SubScreen } from '@/components/SubScreen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useProfile, useSignedUrl } from '@/hooks/queries';
import { useSafetyActions } from '@/hooks/useSafetyActions';
import { formatDate, formatNumber } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { type Colors, fonts, makeStyles, radius, spacing, useColors } from '@/theme';

const statList = (colors: Colors): { key: StatName; color: string }[] => [
  { key: 'courage', color: colors.warm },
  { key: 'curiosity', color: colors.accent },
  { key: 'social', color: colors.text },
  { key: 'explorer', color: colors.muted },
];

// Someone else's profile. Strangers only see name and mutual friends;
// friends see level, streak, badges and recent quests.
export default function UserProfileScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const profile = useProfile(id);
  const safety = useSafetyActions();
  const [busy, setBusy] = useState(false);

  if (profile.isPending) {
    return (
      <SubScreen title="">
        <LoadingView />
      </SubScreen>
    );
  }
  if (profile.isError) {
    return (
      <SubScreen title="">
        <ErrorView error={profile.error} onRetry={() => profile.refetch()} />
      </SubScreen>
    );
  }

  const p = profile.data;
  const isFriendOrSelf = p.relationship === 'friends' || p.relationship === 'self';

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['profile'] }),
        queryClient.invalidateQueries({ queryKey: ['friends'] }),
        queryClient.invalidateQueries({ queryKey: ['feed'] }),
      ]);
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function onMenu() {
    const options = [
      { label: t('report.user'), onPress: () => safety.openReport('user', p.id) },
      ...(p.relationship === 'friends'
        ? [{ label: t('friends.remove'), onPress: () => safety.confirmRemove(p.id, p.display_name) }]
        : []),
      { label: t('block.action'), destructive: true, onPress: () => safety.confirmBlock(p.id, p.display_name) },
    ];
    safety.openMenu(p.display_name, options);
  }

  const maxStat = Math.max(10, ...Object.values(p.stats ?? {}));

  return (
    <SubScreen title={p.relationship === 'self' ? t('profile.title') : ''}>
      <View style={styles.identity}>
        <Avatar name={p.display_name} path={p.avatar_path} size={80} />
        <View style={styles.flex}>
          <AppText variant="title">{p.display_name}</AppText>
          <AppText variant="secondary">@{p.username}</AppText>
          <AppText variant="label">
            {p.city_id ? `${t(`cities.${p.city_id}`)} · ` : ''}
            {t('profile.memberSince', { date: formatDate(new Date(p.member_since), { month: 'long', year: 'numeric' }) })}
          </AppText>
          {p.relationship !== 'self' && p.mutual_friends > 0 ? (
            <AppText variant="label">{t('userProfile.mutual', { count: p.mutual_friends })}</AppText>
          ) : null}
        </View>
        {p.relationship !== 'self' ? (
          <IconButton
            icon={<MoreHorizontal size={22} color={colors.muted} />}
            onPress={onMenu}
            accessibilityLabel={t('feed.moreA11y')}
          />
        ) : null}
      </View>

      {p.relationship === null ? (
        <Button title={t('friends.add')} loading={busy} onPress={() => run(() => sendFriendRequest(p.id))} />
      ) : p.relationship === 'request_sent' ? (
        <Button title={t('friends.statusSent')} variant="secondary" disabled onPress={() => {}} />
      ) : p.relationship === 'request_received' && p.friendship_id ? (
        <View style={styles.buttons}>
          <Button
            title={t('friends.accept')}
            loading={busy}
            onPress={() => run(() => respondFriendRequest(p.friendship_id!, true))}
            style={styles.flex}
          />
          <Button
            title={t('friends.decline')}
            variant="secondary"
            disabled={busy}
            onPress={() => run(() => respondFriendRequest(p.friendship_id!, false))}
            style={styles.flex}
          />
        </View>
      ) : p.relationship === 'friends' ? (
        <Button title={t('userProfile.challenge')} variant="secondary" onPress={() => router.push('/duel/new')} />
      ) : null}

      {!isFriendOrSelf ? (
        <Card>
          <View style={styles.row}>
            <Lock size={18} color={colors.muted} />
            <AppText variant="secondary" style={styles.flex}>
              {t('userProfile.private')}
            </AppText>
          </View>
        </Card>
      ) : (
        <>
          <View style={styles.metrics}>
            <Metric label={t('profile.level')} value={p.level ?? 1} />
            <Metric label={t('userProfile.weekXp')} value={p.week_xp ?? 0} />
            <Metric label={t('profile.streak')} value={p.current_streak ?? 0} accent />
          </View>

          <Card>
            <View style={styles.between}>
              <AppText variant="body">{t('userProfile.quests')}</AppText>
              <AppText variant="bodyStrong">{formatNumber(p.quests_count ?? 0)}</AppText>
            </View>
            <View style={styles.between}>
              <AppText variant="body">{t('profile.districts')}</AppText>
              <AppText variant="bodyStrong">{formatNumber(p.districts_count ?? 0)}</AppText>
            </View>
            <View style={styles.between}>
              <AppText variant="body">{t('profile.longestStreak', { count: p.longest_streak ?? 0 })}</AppText>
              <Flame size={18} color={colors.warm} />
            </View>
          </Card>

          {p.stats ? (
            <Card>
              <AppText variant="heading" accessibilityRole="header">
                {t('profile.statsTitle')}
              </AppText>
              {statList(colors).map((s) => (
                <StatBar key={s.key} label={t(`stats.${s.key}`)} value={p.stats![s.key]} max={maxStat} color={s.color} />
              ))}
            </Card>
          ) : null}

          {p.achievements?.length ? (
            <Card>
              <AppText variant="heading" accessibilityRole="header">
                {t('achievements.title')}
              </AppText>
              <View style={styles.badges}>
                {p.achievements.map((a) => (
                  <View key={a.id} style={styles.badge} accessible accessibilityLabel={a.title}>
                    <View style={styles.badgeCircle}>
                      <BadgeIcon name={a.icon} size={20} color={colors.onAccent} />
                    </View>
                    <AppText variant="label" numberOfLines={2} style={styles.center}>
                      {a.title}
                    </AppText>
                  </View>
                ))}
              </View>
            </Card>
          ) : null}

          {p.recent?.length ? (
            <View style={styles.section}>
              <AppText variant="heading" accessibilityRole="header">
                {t('userProfile.recent')}
              </AppText>
              <View style={styles.grid}>
                {p.recent.map((r) => (
                  <PhotoTile
                    key={r.completion_id}
                    path={r.photo_back_path}
                    label={r.quest_title}
                    onPress={() => router.push({ pathname: '/completion/[id]', params: { id: r.completion_id } })}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </>
      )}

      <ActionSheet
        visible={!!safety.sheet}
        title={safety.sheet?.title}
        options={safety.sheet?.options ?? []}
        onClose={safety.closeSheet}
      />
    </SubScreen>
  );
}

function Metric({ label, value, accent = false }: { label: string; value: number; accent?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.metric} accessible accessibilityLabel={`${label}: ${formatNumber(value)}`}>
      <AppText variant="title" style={accent ? styles.accent : styles.metricValue}>
        {formatNumber(value)}
      </AppText>
      <AppText variant="label">{label}</AppText>
    </View>
  );
}

function PhotoTile({ path, label, onPress }: { path: string; label: string; onPress: () => void }) {
  const styles = useStyles();
  const { data: url } = useSignedUrl('proofs', path);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.tile}>
      {url ? <Image source={{ uri: url }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  metrics: { flexDirection: 'row', gap: spacing.sm },
  metric: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    gap: spacing.xs,
  },
  metricValue: { fontFamily: fonts.headingBold },
  accent: { fontFamily: fonts.headingBold, color: colors.warm },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  badges: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  badge: { width: '25%', alignItems: 'center', gap: 4 },
  badgeCircle: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  section: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '31.5%',
    aspectRatio: 3 / 4,
    borderRadius: radius.button,
    overflow: 'hidden',
    backgroundColor: colors.line,
  },
}));
