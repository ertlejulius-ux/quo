import { useQueryClient } from '@tanstack/react-query';
import { Bell, CalendarDays, Heart, Megaphone, MessageCircle, Tag, UserPlus, Users } from 'lucide-react-native';
import type { TFunction } from 'i18next';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import { markNotificationsRead } from '@/api/growth';
import type { AppNotification } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { SubScreen } from '@/components/SubScreen';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { useNotifications } from '@/hooks/queries';
import { formatPostTime } from '@/i18n/format';
import { openNotificationTarget, routeForNotification } from '@/lib/push';
import { makeStyles, radius, spacing, useColors } from '@/theme';

// Left from the time with points and duels. Nobody needs to see these any more.
const OLD = ['achievement', 'coop_bonus', 'referral_reward', 'duel_challenge', 'duel_accepted', 'challenge_reached'];

// The bell: hearts, comments, friends and news.
export default function NotificationsScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const list = useNotifications();
  const items = (list.data?.pages.flat() ?? []).filter((n) => !OLD.includes(n.type));

  // Opening the inbox marks everything as read.
  const hasUnread = (list.data?.pages.flat() ?? []).some((n) => !n.read);
  useEffect(() => {
    if (!hasUnread) return;
    markNotificationsRead()
      .then(() => queryClient.invalidateQueries({ queryKey: ['progress'] }))
      .catch(() => {});
  }, [hasUnread, queryClient]);

  return (
    <SubScreen title={t('inbox.title')}>
      {list.isPending ? (
        <LoadingView />
      ) : list.isError ? (
        <ErrorView error={list.error} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyView title={t('inbox.emptyTitle')} text={t('inbox.emptyText')} />
      ) : (
        <View style={styles.list}>
          {items.map((n) => (
            <NotificationRow key={n.id} item={n} />
          ))}
          {list.hasNextPage ? (
            <Button
              title={t('feed.loadMore')}
              variant="secondary"
              loading={list.isFetchingNextPage}
              onPress={() => list.fetchNextPage()}
            />
          ) : null}
        </View>
      )}
    </SubScreen>
  );
}

const ICONS: Partial<Record<AppNotification['type'], typeof Bell>> = {
  friend_request: UserPlus,
  friend_accepted: Users,
  flame: Heart,
  comment: MessageCircle,
  nudge: Bell,
  tagged: Tag,
  event_invite: CalendarDays,
  event_yes: CalendarDays,
  quest_invite: Users,
  quest_yes: Users,
  referral_joined: UserPlus,
  broadcast: Megaphone,
};

function notificationText(n: AppNotification, t: TFunction) {
  const name = n.actor?.display_name ?? '';
  switch (n.type) {
    case 'broadcast':
      return { title: n.data.title ?? '', body: n.data.body ?? '' };
    case 'tagged':
    case 'quest_invite':
    case 'quest_yes':
      return { title: t(`inbox.types.${n.type}`, { name }), body: String(n.data.quest_title ?? '') };
    case 'event_invite':
    case 'event_yes':
      return { title: t(`inbox.types.${n.type}`, { name }), body: String(n.data.event_title ?? '') };
    default:
      return { title: t(`inbox.types.${n.type}` as 'inbox.types.flame', { name }), body: '' };
  }
}

function NotificationRow({ item }: { item: AppNotification }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const Icon = ICONS[item.type] ?? Bell;
  const text = notificationText(item, t);
  // A message without a link leads here: opening it would stack this page on itself.
  const leads = routeForNotification(item) !== '/notifications';
  return (
    <Pressable
      onPress={() => openNotificationTarget(item)}
      disabled={!leads}
      accessibilityRole={leads ? 'button' : 'text'}
      accessibilityLabel={`${text.title}. ${text.body}`}
      style={({ pressed }) => [styles.row, !item.read && styles.unread, pressed && styles.pressed]}
    >
      {item.actor ? (
        <View>
          <Avatar name={item.actor.display_name} path={item.actor.avatar_path} size={40} />
          <View style={styles.iconBadge}>
            <Icon size={12} color={colors.onAccent} />
          </View>
        </View>
      ) : (
        <View style={styles.iconCircle}>
          <Icon size={20} color={colors.onAccent} />
        </View>
      )}
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{text.title}</AppText>
        {text.body ? <AppText variant="secondary">{text.body}</AppText> : null}
        <AppText variant="label">{formatPostTime(item.created_at)}</AppText>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  list: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.button,
  },
  unread: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  pressed: { opacity: 0.6 },
  flex: { flex: 1, gap: 2 },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
