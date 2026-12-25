import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { UserPlus, UsersRound } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { feedHours } from '@/api/places';
import { respondFriendRequest, setReaction } from '@/api/social';
import type { FeedItem } from '@/api/types';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { FeedCard } from '@/components/FeedCard';
import { FriendSuggestions } from '@/components/FriendSuggestions';
import { IconButton } from '@/components/IconButton';
import { OutNow, outKey } from '@/components/OutNow';
import { RevealMark } from '@/components/marks';
import { Pressable } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { useChoices, useGroupFeed, useGroups } from '@/hooks/choices';
import { useFeed, useFriends } from '@/hooks/queries';
import { useOpenPosts } from '@/hooks/useOpenPosts';
import { usePhotoActions } from '@/hooks/usePhotoActions';
import { useSafetyActions } from '@/hooks/useSafetyActions';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { TODAY } from '@/lib/nav';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

// A pair is shown once, both photos side by side.
function onePerPair(items: FeedItem[]) {
  const shown = new Set<string>();
  return items.filter((item) => {
    if (!item.partner) return true;
    if (shown.has(item.completion_id)) return false;
    shown.add(item.partner.partner_post);
    return true;
  });
}

// Photos of the last 24 hours, from friends or from one group. The feed has an end.
export default function FeedScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const friends = useFriends();
  const groups = useGroups();
  const mine = (groups.data ?? []).filter((g) => g.joined);
  const [picked, setPicked] = useState<string | null>(null); // null = friends
  const group = mine.find((g) => g.id === picked) ?? null;
  const friendFeed = useFeed();
  const groupFeed = useGroupFeed(group?.id ?? null);
  const feed = group ? groupFeed : friendFeed;
  const safety = useSafetyActions();
  const photoOptions = usePhotoActions();
  const outToday = (useChoices().data?.done ?? 0) > 0;

  const received = (friends.data ?? []).filter((f) => f.status === 'request_received');
  const hasFriends = (friends.data ?? []).some((f) => f.status === 'friends');
  const posts = useMemo(() => feed.data?.pages.flat() ?? [], [feed.data]);
  const items = useOpenPosts(posts);

  async function onRespond(requestId: string, accept: boolean) {
    try {
      await respondFriendRequest(requestId, accept);
      void queryClient.invalidateQueries({ queryKey: ['friends'] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }

  async function onReact(item: FeedItem, glyph: string | null) {
    try {
      await setReaction(item.completion_id, glyph);
      feedback(glyph ? 'reaction' : 'tick');
      await queryClient.invalidateQueries({ queryKey: ['feed'] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }

  const openComments = (item: FeedItem) => router.push({ pathname: '/completion/[id]', params: { id: item.completion_id } });
  function onOpenMenu(item: FeedItem) {
    if (item.is_own) return safety.openMenu(undefined, [{ label: t('feed.openComments'), onPress: () => openComments(item) }, ...photoOptions({ id: item.completion_id })]);
    const friend = (friends.data ?? []).some((f) => f.user_id === item.user_id && f.status === 'friends');
    safety.openMenu(item.display_name, [
      { label: t('report.photo'), onPress: () => safety.openReport('completion', item.completion_id) },
      { label: t('report.user'), onPress: () => safety.openReport('user', item.user_id) },
      ...(friend ? [{ label: t('friends.remove'), onPress: () => safety.confirmRemove(item.user_id, item.display_name) }] : []),
      { label: t('block.action'), destructive: true, onPress: () => safety.confirmBlock(item.user_id, item.display_name) },
    ]);
  }

  const empty = group
    ? <EmptyView title={t('feed.emptyTitle')} text={t('feed.emptyGroup', { hours: feedHours() })} />
    : hasFriends
      ? <EmptyView title={t('feed.emptyTitle')} text={t('feed.emptyText', { hours: feedHours() })} />
      : (
        <View style={styles.start}>
          <EmptyView title={t('feed.emptyNoFriendsTitle')} text={t('feed.emptyNoFriendsText')} />
          <Button title={t('friends.find')} onPress={() => router.push('/friends/add')} />
          <Button title={t('groups.find')} variant="secondary" onPress={() => router.push('/groups')} />
        </View>
      );

  return (
    <Screen
      title={t('tabs.friends')}
      onRefresh={() => Promise.all([feed.refetch(), friends.refetch(), groups.refetch(), queryClient.invalidateQueries({ queryKey: ['suggestions'] }), queryClient.invalidateQueries({ queryKey: outKey })])}
      headerRight={
        <>
          <IconButton icon={<UsersRound size={24} color={colors.text} />} onPress={() => router.push('/groups')} accessibilityLabel={t('groups.title')} />
          <IconButton icon={<UserPlus size={24} color={colors.text} />} onPress={() => router.push('/friends/add')} accessibilityLabel={t('friends.addA11y')} />
        </>
      }
    >
      {mine.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={styles.tabsContent} accessibilityRole="tablist">
          {[{ id: null, name: t('friends.title') }, ...mine].map((tab) => {
            const on = tab.id === (group?.id ?? null);
            return (
              <Pressable key={tab.id ?? 'friends'} accessibilityRole="tab" accessibilityState={{ selected: on }}
                onPress={() => { if (!on) feedback('tick'); setPicked(tab.id); }} style={[styles.tab, on && styles.tabOn]}>
                <AppText variant="bodyStrong" style={{ color: on ? colors.bg : colors.text }} numberOfLines={1}>{tab.name}</AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {!group && received.map((r) => (
        <View key={r.friendship_id} style={styles.request}>
          {/* The profile has "report" and "block", for requests from people someone doesn't want. */}
          <Pressable accessibilityRole="button" accessibilityLabel={t('feed.openProfileA11y', { name: r.display_name })}
            onPress={() => router.push({ pathname: '/user/[id]', params: { id: r.user_id } })} style={styles.who}>
            <Avatar name={r.display_name} path={r.avatar_path} />
            <View style={styles.flex}>
              <AppText variant="bodyStrong" numberOfLines={1}>{r.display_name}</AppText>
              <AppText variant="label" numberOfLines={1}>@{r.username}</AppText>
            </View>
          </Pressable>
          <View style={styles.answer}>
            <Button title={t('friends.accept')} onPress={() => onRespond(r.friendship_id, true)} style={styles.small} />
            <Button title={t('friends.decline')} variant="secondary" onPress={() => onRespond(r.friendship_id, false)} style={styles.small} />
          </View>
        </View>
      ))}

      {!group && hasFriends ? <OutNow /> : null}

      {group ? null : <FriendSuggestions />}

      {feed.isPending ? <LoadingView />
        : feed.isError && !items.length ? <ErrorView error={feed.error} onRetry={() => feed.refetch()} />
        : !items.length ? empty
        : (
          <>
            {onePerPair(items).map((item) => (
              <FeedCard key={item.completion_id} item={item} hideTime={group?.kind === 'city' && !item.is_own} onReact={(glyph) => onReact(item, glyph)}
                onOpenComments={() => openComments(item)} onOpenMenu={() => onOpenMenu(item)} />
            ))}
            {feed.isFetchNextPageError ? <ErrorView error={feed.error} onRetry={() => feed.fetchNextPage()} />
              : feed.hasNextPage ? <Button title={t('feed.loadMore')} variant="ghost" loading={feed.isFetchingNextPage} onPress={() => feed.fetchNextPage()} />
              : (
                <View style={styles.end}>
                  <RevealMark size={36} color={colors.accent} />
                  <AppText variant="heading" style={styles.centered}>{t('feed.end')}</AppText>
                  <AppText variant="secondary" style={styles.centered}>{t(outToday ? 'feed.endDone' : 'feed.endOpen')}</AppText>
                  {outToday ? null : <Button title={t('feed.toQuests')} variant="secondary" onPress={() => router.navigate(TODAY)} />}
                </View>
              )}
          </>
        )}

      <ActionSheet visible={!!safety.sheet} title={safety.sheet?.title} options={safety.sheet?.options ?? []} onClose={safety.closeSheet} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  tabs: { flexGrow: 0, marginHorizontal: -layout.screenPadding },
  tabsContent: { gap: spacing.sm, paddingHorizontal: layout.screenPadding },
  tab: {
    minHeight: layout.minTouchSize, maxWidth: 220, justifyContent: 'center', paddingHorizontal: spacing.lg,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface,
  },
  tabOn: { backgroundColor: colors.text, borderColor: colors.text },
  request: { gap: spacing.sm },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: layout.minTouchSize },
  answer: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  small: { flex: 1, minHeight: 44, paddingHorizontal: spacing.md },
  start: { flex: 1, justifyContent: 'center', gap: spacing.sm },
  end: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  centered: { textAlign: 'center' },
}));
