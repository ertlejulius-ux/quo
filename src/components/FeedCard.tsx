import { useState } from 'react';
import { router } from 'expo-router';
import { Heart, MessageCircle, MoreHorizontal } from 'lucide-react-native';
import { Animated, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useReducedMotion } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import type { FeedItem } from '@/api/types';
import { postClosesAt } from '@/hooks/useOpenPosts';
import { formatPostTime } from '@/i18n/format';
import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { posterText } from '@/lib/tierColors';
import { feedback } from '@/lib/haptics';

import { IconButton } from './IconButton';
import { ProofPhoto } from './ProofPhoto';

type Props = {
  item: FeedItem;
  hideTime?: boolean; // groups with strangers: nobody needs to know when someone was where
  onReact: (glyph: string | null) => Promise<void>;
  onOpenComments: () => void;
  onOpenMenu: () => void;
};

const HEART = '❤️'; // how the server stores a like

export function FeedCard({ item, hideTime, onReact, onOpenComments, onOpenMenu }: Props) {
  const [busy, setBusy] = useState(false);
  const liked = item.i_reacted || !!item.reactions?.some((r) => r.mine);
  async function like(on: boolean) {
    if (busy) return;
    setBusy(true);
    try { await onReact(on ? HEART : null); }
    finally { setBusy(false); }
  }
  const calm = useReducedMotion();
  const [burst] = useState(() => new Animated.Value(0));
  // Double tap on the photo: like it (never unlikes) with a short heart.
  function likeByTap() {
    feedback('reaction');
    burst.setValue(calm ? 1 : 0);
    Animated.sequence([
      calm ? Animated.delay(120) : Animated.spring(burst, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }),
      Animated.timing(burst, { toValue: 0, duration: 260, delay: 280, useNativeDriver: true }),
    ]).start();
    if (!liked) void like(true);
  }
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const partner = item.partner;

  return (
    <View style={styles.post}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: item.user_id } })}
          accessibilityRole="button"
          accessibilityLabel={t('feed.openProfileA11y', { name: item.display_name })}
          style={({ pressed }) => [styles.headerPerson, pressed && styles.pressed]}
        >
          <Avatar name={item.display_name} path={item.avatar_path} size={34} />
          <View style={styles.headerText}>
            <AppText variant="bodyStrong" numberOfLines={1}>
              {item.is_own ? t('feed.you') : item.display_name}
            </AppText>
            {hideTime ? null : (
              <AppText variant="label" style={{ color: colors.muted }}>{formatPostTime(item.created_at)}</AppText>
            )}
          </View>
        </Pressable>
        <IconButton
          icon={<MoreHorizontal size={22} color={colors.muted} />}
          onPress={onOpenMenu}
          accessibilityLabel={t('feed.moreA11y')}
        />
      </View>

      <View style={styles.print}>
        <View style={styles.pair}>
          <View style={styles.half}>
            <ProofPhoto closesAt={item.is_own ? undefined : postClosesAt(item.created_at)} onDoubleTap={likeByTap} backPath={item.photo_back_path} frontPath={item.photo_front_path} questTitle={item.quest_title} />
          </View>
          {partner ? (
            <View style={styles.half}>
              <ProofPhoto closesAt={postClosesAt(partner.created_at)} backPath={partner.back_path} frontPath={partner.front_path} questTitle={item.quest_title} />
            </View>
          ) : null}
        </View>
        <Animated.View pointerEvents="none" style={[styles.burst, { opacity: burst, transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.1] }) }] }]}>
          <Heart size={88} color={posterText.strong} fill={posterText.strong} strokeWidth={1.5} />
        </Animated.View>
      </View>

      <View style={styles.footer}>
        <View style={styles.titleBlock}>
          <AppText variant="bodyStrong">{item.quest_title}</AppText>
          {partner ? (
            // Opens the other one's post, with its own comments.
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/completion/[id]', params: { id: partner.partner_post } })} hitSlop={8}>
              <AppText variant="secondary" style={{ color: colors.accent }}>{t('feed.together', { name: partner.display_name })}</AppText>
            </Pressable>
          ) : null}
          {item.tagged_users?.length ? (
            <AppText variant="secondary">
              {t('feed.with', { names: item.tagged_users.map((u) => u.display_name).join(', ') })}
            </AppText>
          ) : null}
        </View>
        <View style={styles.actions}>
          <Pressable disabled={busy} onPress={() => like(!liked)}
            accessibilityRole="button" accessibilityState={{ selected: liked }}
            accessibilityLabel={t('feed.likeA11y', { count: item.flame_count })}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
            <Heart size={23} strokeWidth={1.8} color={liked ? colors.warm : colors.text} fill={liked ? colors.warm : 'transparent'} />
            {item.flame_count > 0 ? <AppText variant="bodyStrong" style={styles.count}>{item.flame_count}</AppText> : null}
          </Pressable>
          <Pressable
            onPress={onOpenComments}
            accessibilityRole="button"
            accessibilityLabel={t('feed.commentsA11y', { count: item.comment_count })}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <MessageCircle size={22} color={colors.text} strokeWidth={1.8} />
            <AppText variant="bodyStrong" style={styles.count}>
              {item.comment_count}
            </AppText>
          </Pressable>
        </View>
      </View>
      {item.note ? <AppText variant="body" style={styles.note}>{item.note}</AppText> : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  print: { alignSelf: 'center', width: '100%' },
  pair: { flexDirection: 'row', gap: spacing.xs },
  half: { flex: 1 },
  burst: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  post: {
    gap: spacing.sm,
    paddingBottom: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerPerson: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
  },
  footer: {
    flexDirection: 'row', flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  titleBlock: {
    minWidth: 94,
    flex: 1,
    paddingTop: spacing.sm,
    gap: 2,
  },
  actions: {
    flexDirection: 'row',
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: layout.minTouchSize,
    minWidth: layout.minTouchSize,
    paddingHorizontal: spacing.xs,
    justifyContent: 'center',
  },
  count: {
    fontVariant: ['tabular-nums'],
  },
  note: { marginTop: -spacing.sm },
  pressed: {
    opacity: 0.6,
  },
}));
