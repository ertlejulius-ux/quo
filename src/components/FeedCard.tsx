import { useFlag } from '@/store/remote';
import { usePersonal } from '@/store/style';
import { useState } from 'react';
import { EmojiSheet } from './EmojiSheet';
import { router } from 'expo-router';
import { Heart, MessageCircle, MoreHorizontal } from 'lucide-react-native';
import { Animated, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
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
import { SelfieReply } from './SelfieReply';
import { ProofPhoto } from './ProofPhoto';

type Props = {
  item: FeedItem;
  hasReply: boolean;
  index?: number;
  onReact: (glyph: string | null) => Promise<void>;
  onOpenComments: () => void;
  onOpenMenu: () => void;
};

export function FeedCard({ item, hasReply, onReact, onOpenComments, onOpenMenu }: Props) {
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const emojiEnabled = useFlag('emoji_reactions');
  const repliesEnabled = useFlag('selfie_replies');
  const personalQuick = usePersonal('quick');
  const quick = emojiEnabled ? personalQuick : '❤️';
  const mine = item.reactions?.find(r => r.mine)?.glyph ?? (item.i_reacted ? '❤️' : undefined);
  const shown = mine;
  async function react(glyph: string | null) {
    if (busy) return;
    setBusy(true);
    try { await onReact(glyph === mine ? null : glyph); }
    finally { setBusy(false); }
  }
  const [burst] = useState(() => new Animated.Value(0));
  // Double tap on the photo: like it (never unlikes) with a short heart.
  function likeByTap() {
    feedback('reaction');
    burst.setValue(0);
    Animated.sequence([
      Animated.spring(burst, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }),
      Animated.timing(burst, { toValue: 0, duration: 260, delay: 280, useNativeDriver: true }),
    ]).start();
    if (!mine) void react(quick);
  }
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();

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
            <AppText variant="label" style={{ color: colors.muted }}>
              {formatPostTime(item.created_at)}
              {item.streak && item.streak > 1 ? ` · ${t('feed.streakShort', { count: item.streak })}` : ''}
            </AppText>
          </View>
        </Pressable>
        <IconButton
          icon={<MoreHorizontal size={22} color={colors.muted} />}
          onPress={onOpenMenu}
          accessibilityLabel={t('feed.moreA11y')}
        />
      </View>

      <View style={styles.print}>
        <ProofPhoto closesAt={item.is_own ? undefined : postClosesAt(item.created_at)} onDoubleTap={likeByTap} onLongPress={emojiEnabled ? () => setPicking(true) : undefined} backPath={item.photo_back_path} frontPath={item.photo_front_path} questTitle={item.quest_title} />
        <Animated.View pointerEvents="none" style={[styles.burst, { opacity: burst, transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.1] }) }] }]}>
          <Heart size={88} color={posterText.strong} fill={posterText.strong} strokeWidth={1.5} />
        </Animated.View>
      </View>

      <View style={styles.footer}>
        <View style={styles.titleBlock}>
          <AppText variant="bodyStrong">{item.quest_title}</AppText>
          {item.tagged_users?.length ? (
            <AppText variant="secondary">
              {t('feed.with', { names: item.tagged_users.map((u) => u.display_name).join(', ') })}
            </AppText>
          ) : null}
        </View>
        <View style={styles.actions}>
          <Pressable disabled={busy} onLongPress={emojiEnabled ? () => setPicking(true) : undefined}
            onPress={() => react(mine ? null : quick)}
            accessibilityRole="button" accessibilityState={{ selected: !!mine }}
            accessibilityLabel={(mine ?? quick) + ' · ' + item.flame_count}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
            {shown === '❤️' ? <Heart size={23} strokeWidth={1.8} color={colors.warm} fill={colors.warm} /> : shown ? <AppText style={{fontSize:20}}>{shown}</AppText> :
              quick === '❤️' ? <Heart size={23} strokeWidth={1.8} color={colors.text}/> : <AppText>{quick}</AppText>}
            {item.flame_count > 0 && <AppText variant="bodyStrong" style={styles.count}>
              {item.reactions?.filter(r=>r.glyph!==(mine ?? quick)).slice(0,2).map(r=>r.glyph).join('')}{' '}{item.flame_count}
            </AppText>}
          </Pressable>
          {emojiEnabled && picking && <EmojiSheet reactions={item.reactions ?? []} selected={mine}
            close={() => setPicking(false)} onSelect={react} />}
          {repliesEnabled && <SelfieReply item={item} marked={hasReply} />}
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
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  print: { alignSelf: 'center', width: '100%' },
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
  pressed: {
    opacity: 0.6,
  },
}));
