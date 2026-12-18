import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Check, Hand, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { nudgeFriend } from '@/api/growth';
import { respondDuel, respondFriendRequest, setFlame } from '@/api/social';
import type { FeedItem, Friend } from '@/api/types';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DuelCard } from '@/components/DuelCard';
import { FeedCard } from '@/components/FeedCard';
import { IconButton } from '@/components/IconButton';
import { InviteCard } from '@/components/InviteCard';
import { LeaderboardList } from '@/components/LeaderboardList';
import { Screen } from '@/components/Screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { useDuels, useFeed, useFriends, useLeaderboard, useMyProfile } from '@/hooks/queries';
import { useSafetyActions } from '@/hooks/useSafetyActions';
import { errorMessage } from '@/lib/errors';
import { useFlag } from '@/store/remote';
import { useUserId } from '@/store/session';
import { spacing, useColors } from '@/theme';

export default function FriendsScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const userId = useUserId();
  const profile = useMyProfile();
  const friends = useFriends();
  const duels = useDuels();
  const feed = useFeed();
  const safety = useSafetyActions();
  const [duelBusy, setDuelBusy] = useState(false);
  const [nudging, setNudging] = useState<string | null>(null);
  const leaderboardEnabled = useFlag('leaderboard');
  const nudgesEnabled = useFlag('nudges');
  const leaderboard = useLeaderboard('week');

  const received = (friends.data ?? []).filter((f) => f.status === 'request_received');
  const friendList = (friends.data ?? []).filter((f) => f.status === 'friends');
  const friendCount = friendList.length;
  // Friends who did not do their quest today come first (they can be nudged).
  const friendsToday = [...friendList].sort((a, b) => Number(!!a.completed_today) - Number(!!b.completed_today));
  // The duel of this week (not finished) comes first, otherwise last week's result.
  const duel = (duels.data ?? []).find((d) => !d.finished) ?? (duels.data ?? [])[0] ?? null;
  const items = feed.data?.pages.flat() ?? [];

  const refreshing = feed.isRefetching || friends.isRefetching || duels.isRefetching;
  const onRefresh = () => {
    feed.refetch();
    friends.refetch();
    duels.refetch();
    leaderboard.refetch();
  };

  async function onNudge(friend: Friend) {
    setNudging(friend.user_id);
    try {
      await nudgeFriend(friend.user_id);
      Haptics.selectionAsync().catch(() => {});
      await queryClient.invalidateQueries({ queryKey: ['friends'] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setNudging(null);
    }
  }

  async function onRespondRequest(requestId: string, accept: boolean) {
    try {
      await respondFriendRequest(requestId, accept);
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }

  async function onRespondDuel(accept: boolean) {
    if (!duel) return;
    setDuelBusy(true);
    try {
      await respondDuel(duel.id, accept);
      await queryClient.invalidateQueries({ queryKey: ['duels'] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setDuelBusy(false);
    }
  }

  async function onToggleFlame(item: FeedItem) {
    if (!userId) return;
    try {
      await setFlame(item.completion_id, userId, !item.i_reacted);
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }

  function onOpenMenu(item: FeedItem) {
    if (item.is_own) {
      safety.openMenu(undefined, [
        { label: t('feed.openComments'), onPress: () => openComments(item) },
      ]);
      return;
    }
    safety.openMenu(item.display_name, [
      { label: t('report.photo'), onPress: () => safety.openReport('completion', item.completion_id) },
      { label: t('report.user'), onPress: () => safety.openReport('user', item.user_id) },
      { label: t('friends.remove'), onPress: () => safety.confirmRemove(item.user_id, item.display_name) },
      { label: t('block.action'), destructive: true, onPress: () => safety.confirmBlock(item.user_id, item.display_name) },
    ]);
  }

  function openComments(item: FeedItem) {
    router.push({ pathname: '/completion/[id]', params: { id: item.completion_id } });
  }

  return (
    <Screen
      title={t('friends.title')}
      refreshing={refreshing}
      onRefresh={onRefresh}
      headerRight={
        <IconButton
          icon={<UserPlus size={24} color={colors.text} />}
          onPress={() => router.push('/friends/add')}
          accessibilityLabel={t('friends.addA11y')}
        />
      }
    >
      <DuelCard
        duel={duel}
        myName={profile.data?.display_name ?? ''}
        myAvatarPath={profile.data?.avatar_path}
        busy={duelBusy}
        onChallenge={() => (friendCount > 0 ? router.push('/duel/new') : router.push('/friends/add'))}
        onRespond={onRespondDuel}
      />

      {friendCount > 0 ? (
        <Card>
          <AppText variant="heading" accessibilityRole="header">
            {t('friends.todayTitle')}
          </AppText>
          {friendsToday.slice(0, 8).map((f) => (
            <View key={f.user_id} style={styles.requestRow}>
              <Pressable
                onPress={() => router.push({ pathname: '/user/[id]', params: { id: f.user_id } })}
                accessibilityRole="button"
                accessibilityLabel={f.display_name}
                style={styles.person}
              >
                <Avatar name={f.display_name} path={f.avatar_path} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {f.display_name}
                  </AppText>
                  <AppText variant="label">
                    {f.completed_today
                      ? t('friends.doneToday')
                      : f.current_streak > 0
                        ? t('friends.streakOpen', { count: f.current_streak })
                        : t('friends.notYet')}
                  </AppText>
                </View>
              </Pressable>
              {f.completed_today ? (
                <Check size={20} color={colors.accent} />
              ) : nudgesEnabled ? (
                <Button
                  title={f.nudged_today ? t('friends.nudged') : t('friends.nudge')}
                  variant="secondary"
                  icon={<Hand size={16} color={colors.text} />}
                  disabled={!!f.nudged_today}
                  loading={nudging === f.user_id}
                  onPress={() => onNudge(f)}
                  style={styles.smallButton}
                />
              ) : null}
            </View>
          ))}
        </Card>
      ) : null}

      {leaderboardEnabled && (leaderboard.data?.length ?? 0) > 1 ? (
        <Card>
          <AppText variant="heading" accessibilityRole="header">
            {t('leaderboard.weekTitle')}
          </AppText>
          <LeaderboardList entries={leaderboard.data ?? []} limit={5} />
          <Button title={t('leaderboard.showAll')} variant="ghost" onPress={() => router.push('/leaderboard')} />
        </Card>
      ) : null}

      {friendCount < 5 ? <InviteCard /> : null}

      {received.length > 0 ? (
        <Card>
          <AppText variant="heading" accessibilityRole="header">
            {t('friends.requests', { count: received.length })}
          </AppText>
          {received.map((r) => (
            <View key={r.friendship_id} style={styles.requestRow}>
              <Avatar name={r.display_name} path={r.avatar_path} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{r.display_name}</AppText>
                <AppText variant="label">@{r.username}</AppText>
              </View>
              <Button title={t('friends.accept')} onPress={() => onRespondRequest(r.friendship_id, true)} style={styles.smallButton} />
              <Button
                title={t('friends.decline')}
                variant="ghost"
                onPress={() => onRespondRequest(r.friendship_id, false)}
                style={styles.smallButton}
              />
            </View>
          ))}
        </Card>
      ) : null}

      <AppText variant="heading" accessibilityRole="header">
        {t('feed.title')}
      </AppText>

      {feed.isPending ? (
        <LoadingView />
      ) : feed.isError ? (
        <ErrorView error={feed.error} onRetry={() => feed.refetch()} />
      ) : items.length === 0 ? (
        <View>
          <EmptyView
            title={friendCount === 0 ? t('feed.emptyNoFriendsTitle') : t('feed.emptyTitle')}
            text={friendCount === 0 ? t('feed.emptyNoFriendsText') : t('feed.emptyText')}
          />
          {friendCount === 0 ? (
            <Button title={t('friends.find')} variant="secondary" onPress={() => router.push('/friends/add')} />
          ) : null}
        </View>
      ) : (
        <>
          {items.map((item, index) => (
            <FeedCard
              key={item.completion_id}
              item={item}
              index={index}
              onToggleFlame={() => onToggleFlame(item)}
              onOpenComments={() => openComments(item)}
              onOpenMenu={() => onOpenMenu(item)}
            />
          ))}
          {feed.hasNextPage ? (
            <Button
              title={t('feed.loadMore')}
              variant="secondary"
              loading={feed.isFetchingNextPage}
              onPress={() => feed.fetchNextPage()}
            />
          ) : null}
        </>
      )}

      <ActionSheet
        visible={!!safety.sheet}
        title={safety.sheet?.title}
        options={safety.sheet?.options ?? []}
        onClose={safety.closeSheet}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  requestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  person: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  smallButton: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
});
