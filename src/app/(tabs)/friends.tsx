import { usePersonal } from '@/store/style';
import { feedback } from '@/lib/haptics';
import { Stories } from '@/components/Stories';
import { useParticipations } from '@/api/discovery';
import { supabase } from '@/lib/supabase';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Hand, Trophy, UserPlus } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import { nudgeFriend } from '@/api/growth';
import { feedHours } from '@/api/places';
import { respondDuel, respondFriendRequest, setReaction } from '@/api/social';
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
import { ParticipationInbox } from '@/components/ParticipationInbox';
import { Screen } from '@/components/Screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { useDuels, useFeed, useFriends, useLeaderboard, useMyProfile } from '@/hooks/queries';
import { useOpenPosts } from '@/hooks/useOpenPosts';
import { useSafetyActions } from '@/hooks/useSafetyActions';
import { errorMessage } from '@/lib/errors';
import { useFlag } from '@/store/remote';
import { useUserId } from '@/store/session';
import { spacing, useColors } from '@/theme';

export default function FriendsScreen() {
  const storiesEnabled = useFlag('stories');
  const showStories = usePersonal('stories') && storiesEnabled;
  const colors = useColors();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const userId = useUserId();
  const profile = useMyProfile();
  const friends = useFriends();
  const duelsEnabled = useFlag('duels');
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
  const doneToday = friendList.filter((f) => f.completed_today).length;
  // Nudge only people whose streak is still open today. The server enforces the daily limit too.
  const nudgeable = nudgesEnabled
    ? friendList.filter((f) => !f.completed_today && f.current_streak > 0).slice(0, 3)
    : [];
  // The duel of this week (not finished) comes first, otherwise last week's result.
  const duel = (duels.data ?? []).find((d) => !d.finished) ?? (duels.data ?? [])[0] ?? null;
  const posts = useMemo(() => feed.data?.pages.flat() ?? [], [feed.data]);
  const items = useOpenPosts(posts);
  // Only fetch the badges here. Private thumbnails are loaded inside the opened sheet.
  const markers = useQueries({ queries: (feed.data?.pages ?? []).map(page => {
    const ids = page.map(item => item.completion_id);
    return {
      queryKey: ['selfie-markers', userId, ids],
      enabled: !!userId && ids.length > 0,
      queryFn: async () => {
        const { data, error } = await supabase.from('selfie_replies').select('completion_id').in('completion_id', ids);
        if (error) throw error;
        return data.map(r => r.completion_id as string);
      },
    };
  }) });
  const marked = new Set(markers.flatMap(r => r.data ?? []));
  const pending = received.length + (useParticipations().data?.length ?? 0);
  useFocusEffect(useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['selfie-markers'] });
    void queryClient.invalidateQueries({ queryKey: ['together'] });
  }, [queryClient]));

  const onRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['selfie-markers'] });
    void queryClient.invalidateQueries({ queryKey: ['together'] });
    return Promise.all([queryClient.invalidateQueries({queryKey: ['stories']}), feed.refetch(), friends.refetch(), duels.refetch(), leaderboard.refetch()]);
  };

  async function onNudge(friend: Friend) {
    setNudging(friend.user_id);
    try {
      await nudgeFriend(friend.user_id);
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

  async function onReact(item: FeedItem, glyph: string | null) {
    if (!userId) return;
    try {
      await setReaction(item.completion_id, glyph);
      feedback(glyph ? 'reaction' : 'tick');
      await queryClient.invalidateQueries({ queryKey: ['feed'] });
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

  const people = (
    <>
      <ParticipationInbox />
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

      {friendCount > 0 ? (
        <View style={styles.today}>
          <AppText variant="secondary" accessibilityRole="header">
            {t('friends.todaySummary', { done: doneToday, count: friendCount })}
          </AppText>
          {nudgeable.map((f) => (
            <View key={f.user_id} style={styles.requestRow}>
              <Pressable
                onPress={() => router.push({ pathname: '/user/[id]', params: { id: f.user_id } })}
                accessibilityRole="button"
                accessibilityLabel={f.display_name}
                style={styles.person}
              >
                <Avatar name={f.display_name} path={f.avatar_path} size={36} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {f.display_name}
                  </AppText>
                  <AppText variant="label">{t('friends.streakOpen', { count: f.current_streak })}</AppText>
                </View>
              </Pressable>
              <Button
                title={f.nudged_today ? t('friends.nudged') : t('friends.nudge')}
                variant="secondary"
                icon={<Hand size={16} color={colors.text} />}
                disabled={!!f.nudged_today}
                loading={nudging === f.user_id}
                onPress={() => onNudge(f)}
                style={styles.smallButton}
              />
            </View>
          ))}
        </View>
      ) : null}

      {friendCount === 0 && <InviteCard />}
      {duelsEnabled ? <DuelCard
        duel={duel}
        myName={profile.data?.display_name ?? ''}
        myAvatarPath={profile.data?.avatar_path}
        busy={duelBusy}
        onChallenge={() => (friendCount > 0 ? router.push('/duel/new') : router.push('/friends/add'))}
        onRespond={onRespondDuel}
      /> : null}

      {leaderboardEnabled && (leaderboard.data?.length ?? 0) > 1 ? (
        <Pressable
          onPress={() => router.push('/leaderboard')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
        >
          <Trophy size={20} color={colors.text} strokeWidth={1.8} />
          <AppText variant="bodyStrong" style={styles.flex}>
            {t('leaderboard.weekTitle')}
          </AppText>
          <ChevronRight size={20} color={colors.muted} />
        </Pressable>
      ) : null}

    </>
  );
  return (
    <Screen
      detail={{ title: t('friends.title') + (pending ? ' (' + pending + ')' : ''), content: people }}
      title={t('tabs.friends')}
      onRefresh={onRefresh}
      headerRight={
        <IconButton
          icon={<UserPlus size={24} color={colors.text} />}
          onPress={() => router.push('/friends/add')}
          accessibilityLabel={t('friends.addA11y')}
        />
      }
    >
      {showStories && <Stories />}
      {feed.isRefetchError && items.length > 0 && (
        <Button title={t('feed.retry')} variant="ghost" onPress={() => feed.refetch()} />
      )}
      {feed.isPending ? (
        <LoadingView />
      ) : feed.isError && !items.length ? (
        <ErrorView error={feed.error} onRetry={() => feed.refetch()} />
      ) : items.length === 0 ? (
        <View>
          <EmptyView
            title={friendCount === 0 ? t('feed.emptyNoFriendsTitle') : t('feed.emptyTitle')}
            text={friendCount === 0 ? t('feed.emptyNoFriendsText') : t('feed.emptyText', { hours: feedHours() })}
          />
          {friendCount === 0 ? (
            <View style={styles.emptyActions}>
              <Button title={t('friends.find')} variant="secondary" onPress={() => router.push('/friends/add')} />

            </View>
          ) : null}
        </View>
      ) : (
        <>
          {items.map((item) => (
            <FeedCard
              key={item.completion_id}
              item={item}
              hasReply={marked.has(item.completion_id)}
              onReact={glyph => onReact(item, glyph)}
              onOpenComments={() => openComments(item)}
              onOpenMenu={() => onOpenMenu(item)}
            />
          ))}
          {feed.hasNextPage && <Button title={t('feed.loadMore')} variant="ghost" loading={feed.isFetchingNextPage} onPress={() => feed.fetchNextPage()} />}
          {feed.isFetchNextPageError && <ErrorView error={feed.error} onRetry={() => feed.fetchNextPage()} />}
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
  today: { gap: spacing.md },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
  },
  pressed: { opacity: 0.6 },
  emptyActions: { gap: spacing.lg, marginTop: spacing.lg },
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
