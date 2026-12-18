import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Flame, MapPinCheck, MessageCircle, MoreHorizontal } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { FeedItem } from '@/api/types';
import { formatPostTime } from '@/i18n/format';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Card } from './Card';
import { Chip } from './Chip';
import { IconButton } from './IconButton';
import { ProofPhoto } from './ProofPhoto';

type Props = {
  item: FeedItem;
  index: number;
  onToggleFlame: () => void;
  onOpenComments: () => void;
  onOpenMenu: () => void;
};

export function FeedCard({ item, index, onToggleFlame, onOpenComments, onOpenMenu }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();

  return (
    <Card index={Math.min(index, 4)}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: item.user_id } })}
          accessibilityRole="button"
          accessibilityLabel={t('feed.openProfileA11y', { name: item.display_name })}
          style={({ pressed }) => [styles.headerPerson, pressed && styles.pressed]}
        >
          <Avatar name={item.display_name} path={item.avatar_path} size={40} />
          <View style={styles.headerText}>
            <View style={styles.nameRow}>
              <AppText variant="bodyStrong">{item.is_own ? t('feed.you') : item.display_name}</AppText>
              {item.streak && item.streak > 1 ? (
                <View style={styles.streak}>
                  <Flame size={12} color={colors.warm} />
                  <AppText variant="label">{item.streak}</AppText>
                </View>
              ) : null}
            </View>
            <AppText variant="label">{formatPostTime(item.created_at)}</AppText>
          </View>
        </Pressable>
        <IconButton
          icon={<MoreHorizontal size={22} color={colors.muted} />}
          onPress={onOpenMenu}
          accessibilityLabel={t('feed.moreA11y')}
        />
      </View>

      <ProofPhoto backPath={item.photo_back_path} frontPath={item.photo_front_path} questTitle={item.quest_title} />

      <AppText variant="heading">{item.quest_title}</AppText>
      {item.tagged_users?.length ? (
        <AppText variant="secondary">
          {t('feed.with', { names: item.tagged_users.map((u) => u.display_name).join(', ') })}
        </AppText>
      ) : null}
      <View style={styles.chips}>
        <Chip label={t('quest.xp', { xp: item.xp_awarded })} tone="olive" />
        <Chip label={t(`tiers.${item.tier}`)} tone="clay" />
        {item.location_verified ? (
          <Chip label={t('feed.placeReached')} tone="outline" icon={<MapPinCheck size={14} color={colors.text} />} />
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
          style={({ pressed }) => [styles.action, item.i_reacted && styles.actionActive, pressed && styles.pressed]}
        >
          <Flame
            size={20}
            color={item.i_reacted ? colors.warm : colors.text}
            fill={item.i_reacted ? colors.warm : 'transparent'}
          />
          <AppText variant="bodyStrong">{item.flame_count}</AppText>
        </Pressable>
        <Pressable
          onPress={onOpenComments}
          accessibilityRole="button"
          accessibilityLabel={t('feed.commentsA11y', { count: item.comment_count })}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <MessageCircle size={20} color={colors.text} />
          <AppText variant="bodyStrong">{item.comment_count}</AppText>
        </Pressable>
      </View>
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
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
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: layout.minTouchSize,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
  },
  actionActive: {
    borderColor: colors.warm,
    backgroundColor: colors.tint,
  },
  pressed: {
    opacity: 0.6,
  },
}));
