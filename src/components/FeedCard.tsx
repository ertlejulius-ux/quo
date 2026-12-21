import { useFlag } from '@/store/remote';
import { usePersonal } from '@/store/style';
import { useState } from 'react';
import { EmojiSheet } from './EmojiSheet';
import { router } from 'expo-router';
import { Heart, SmilePlus, MessageCircle, MoreHorizontal } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { FeedItem } from '@/api/types';
import { formatPostTime } from '@/i18n/format';
import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';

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
  const compact = usePersonal('compact');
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

          <View style={styles.headerText}>
            <AppText variant="bodyStrong" numberOfLines={1} style={{flexShrink: 1}}>
              {item.is_own ? t('feed.you') : item.display_name}
            </AppText>
            <AppText variant="label">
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

      <View style={[styles.print, compact && {maxWidth:270}]}>
        <ProofPhoto onLongPress={emojiEnabled ? () => setPicking(true) : undefined} backPath={item.photo_back_path} frontPath={item.photo_front_path} questTitle={item.quest_title} />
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
            {shown ? <AppText style={{fontSize:20}}>{shown}</AppText> :
              quick === '❤️' ? <Heart size={22} strokeWidth={1.8} color={colors.text}/> : <AppText>{quick}</AppText>}
            {item.flame_count > 0 && <AppText variant="bodyStrong" style={styles.count}>
              {item.reactions?.filter(r=>r.glyph!==(mine ?? quick)).slice(0,2).map(r=>r.glyph).join('')}{' '}{item.flame_count}
            </AppText>}
          </Pressable>
          {emojiEnabled && <IconButton plain icon={<SmilePlus size={21} color={colors.text} />} onPress={() => setPicking(true)} accessibilityLabel={t('emoji.open')} />}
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
  post: {
    gap: spacing.md,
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
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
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
