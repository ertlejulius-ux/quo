import * as Haptics from 'expo-haptics';
import { Flame, MapPinCheck, MessageCircle, MoreHorizontal } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { FeedItem } from '@/api/types';
import { formatPostTime } from '@/i18n/format';
import { colors, layout, radius, spacing } from '@/theme';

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
  const { t } = useTranslation();

  return (
    <Card index={Math.min(index, 4)}>
      <View style={styles.header}>
        <Avatar name={item.display_name} path={item.avatar_path} size={40} />
        <View style={styles.headerText}>
          <AppText variant="bodyStrong">{item.is_own ? t('feed.you') : item.display_name}</AppText>
          <AppText variant="label">{formatPostTime(item.created_at)}</AppText>
        </View>
        <IconButton
          icon={<MoreHorizontal size={22} color={colors.stone} />}
          onPress={onOpenMenu}
          accessibilityLabel={t('feed.moreA11y')}
        />
      </View>

      <ProofPhoto backPath={item.photo_back_path} frontPath={item.photo_front_path} questTitle={item.quest_title} />

      <AppText variant="heading">{item.quest_title}</AppText>
      <View style={styles.chips}>
        <Chip label={t('quest.xp', { xp: item.xp_awarded })} tone="olive" />
        <Chip label={t(`tiers.${item.tier}`)} tone="clay" />
        {item.location_verified ? (
          <Chip label={t('feed.placeReached')} tone="outline" icon={<MapPinCheck size={14} color={colors.ink} />} />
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
            color={item.i_reacted ? colors.terracotta : colors.ink}
            fill={item.i_reacted ? colors.terracotta : 'transparent'}
          />
          <AppText variant="bodyStrong">{item.flame_count}</AppText>
        </Pressable>
        <Pressable
          onPress={onOpenComments}
          accessibilityRole="button"
          accessibilityLabel={t('feed.commentsA11y', { count: item.comment_count })}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <MessageCircle size={20} color={colors.ink} />
          <AppText variant="bodyStrong">{item.comment_count}</AppText>
        </Pressable>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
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
    borderColor: colors.terracotta,
    backgroundColor: colors.clayLight,
  },
  pressed: {
    opacity: 0.6,
  },
});
