import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Lock, MoreHorizontal } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import { respondFriendRequest, sendFriendRequest } from '@/api/social';
import type { StatName } from '@/api/types';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { FlameIcon } from '@/components/marks';
import { StatBar } from '@/components/StatBar';
import { SubScreen } from '@/components/SubScreen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useProfile, useSignedUrl } from '@/hooks/queries';
import { postClosesAt, useOpenPosts } from '@/hooks/useOpenPosts';
import { useSafetyActions } from '@/hooks/useSafetyActions';
import { formatDate, formatNumber } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { useFlag } from '@/store/remote';
import { type Colors, fonts, makeStyles, radius, spacing, useColors } from '@/theme';

const statList = (colors: Colors): { key: StatName; color: string }[] => [
  { key: 'courage', color: colors.accent },
  { key: 'curiosity', color: colors.accent },
  { key: 'social', color: colors.accent },
  { key: 'explorer', color: colors.accent },
];

// Someone else's profile. Strangers only see name and mutual friends;
// friends see level, streak, badges and recent quests.
export default function UserProfileScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const duelsEnabled = useFlag('duels');
  const achievementsEnabled = useFlag('achievements');
  const profile = useProfile(id);
  const safety = useSafetyActions();
  const [busy, setBusy] = useState(false);
  const own = profile.data?.relationship === 'self';
  const recent = useMemo(() => profile.data?.recent ?? [], [profile.data]);
  const openPosts = useOpenPosts(recent);
  const shownPosts = own ? recent : openPosts;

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
      ) : p.relationship === 'friends' && duelsEnabled ? (
        <Button title={t('userProfile.challenge')} variant="secondary" onPress={() => router.push('/duel/new')} />
      ) : null}

      {!isFriendOrSelf ? (
        <View style={styles.row}>
          <Lock size={18} color={colors.muted} />
          <AppText variant="secondary" style={styles.flex}>
            {t('userProfile.private')}
          </AppText>
        </View>
      ) : (
        <>
          <View style={styles.section}>
            <View style={styles.between}>
              <AppText style={styles.levelNumber}>{t('progress.level', { level: p.level ?? 1 })}</AppText>
              <View style={styles.row}>
                <FlameIcon size={20} color={colors.warm} filled={(p.current_streak ?? 0) > 0} />
                <AppText variant="bodyStrong" style={styles.tabular}>
                  {t('profile.streakDays', { count: p.current_streak ?? 0 })}
                </AppText>
              </View>
            </View>
            <View style={styles.between}>
              <AppText variant="body">{t('userProfile.weekXp')}</AppText>
              <AppText variant="bodyStrong" style={styles.tabular}>{formatNumber(p.week_xp ?? 0)}</AppText>
            </View>
            <View style={styles.between}>
              <AppText variant="body">{t('userProfile.quests')}</AppText>
              <AppText variant="bodyStrong" style={styles.tabular}>{formatNumber(p.quests_count ?? 0)}</AppText>
            </View>
            <AppText variant="secondary">{t('profile.longestStreak', { count: p.longest_streak ?? 0 })}</AppText>
          </View>

          {p.stats ? (
            <View style={styles.section}>
              <AppText variant="heading" accessibilityRole="header">
                {t('profile.statsTitle')}
              </AppText>
              {statList(colors).map((s) => (
                <StatBar key={s.key} label={t(`stats.${s.key}`)} value={p.stats![s.key]} max={maxStat} color={s.color} />
              ))}
            </View>
          ) : null}

          {achievementsEnabled && p.achievements?.length ? (
            <View style={styles.section}>
              <AppText variant="heading" accessibilityRole="header">
                {t('achievements.title')}
              </AppText>
              <View style={styles.badges}>
                {p.achievements.map((a) => (
                  <View key={a.id} style={styles.badge} accessible accessibilityLabel={`${a.title}. ${t('achievements.unlocked')}`}>
                    <Badge icon={a.icon} earned size={48} />
                    <AppText variant="label" numberOfLines={2} style={styles.center}>
                      {a.title}
                    </AppText>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {shownPosts.length ? (
            <View style={styles.section}>
              <AppText variant="heading" accessibilityRole="header">
                {t('userProfile.recent')}
              </AppText>
              <View style={styles.grid}>
                {shownPosts.map((r) => (
                  <PhotoTile
                    closesAt={own ? undefined : postClosesAt(r.created_at)}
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

function PhotoTile({ path, closesAt, label, onPress }: { path: string; closesAt?: number; label: string; onPress: () => void }) {
  const styles = useStyles();
  const { data: url } = useSignedUrl('proofs', path, closesAt);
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
  levelNumber: { fontFamily: fonts.headingBold, fontSize: 28, lineHeight: 34, color: colors.text },
  tabular: { fontVariant: ['tabular-nums'] },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  badges: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  badge: { width: '25%', alignItems: 'center', gap: 4 },
  center: { textAlign: 'center' },
  section: { gap: spacing.md, paddingTop: spacing.xl, borderTopWidth: 1, borderTopColor: colors.line },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '31.5%',
    aspectRatio: 3 / 4,
    borderRadius: radius.button,
    overflow: 'hidden',
    backgroundColor: colors.line,
  },
}));
