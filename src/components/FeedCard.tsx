import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { MessageCircle, MoreHorizontal } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { FeedItem } from '@/api/types';
import { formatPostTime } from '@/i18n/format';
import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { IconButton } from './IconButton';
import { FlameIcon } from './marks';
import { ProofPhoto } from './ProofPhoto';

type Props = {
  item: FeedItem;
  index?: number;
  onToggleFlame: () => void;
  onOpenComments: () => void;
  onOpenMenu: () => void;
};

export function FeedCard({ item, onToggleFlame, onOpenComments, onOpenMenu }: Props) {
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
          <Avatar name={item.display_name} path={item.avatar_path} size={36} />
          <View style={styles.headerText}>
            <AppText variant="bodyStrong" numberOfLines={1}>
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

      <ProofPhoto backPath={item.photo_back_path} frontPath={item.photo_front_path} questTitle={item.quest_title} />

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
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onToggleFlame();
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: item.i_reacted }}
            accessibilityLabel={t('feed.flameA11y', { count: item.flame_count })}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <FlameIcon size={24} color={item.i_reacted ? colors.warm : colors.text} filled={item.i_reacted} />
            <AppText variant="bodyStrong" style={[styles.count, item.i_reacted && { color: colors.warm }]}>
              {item.flame_count}
            </AppText>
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
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  // One post: no card around it. The space and a hairline under it do the separating.
  post: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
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
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  titleBlock: {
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
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  count: {
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.6,
  },
}));
