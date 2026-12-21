import { router } from 'expo-router';
import { Flame } from 'lucide-react-native';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import type { LeaderboardEntry } from '@/api/types';
import { formatNumber } from '@/i18n/format';
import { fonts, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';

export function LeaderboardList({ entries, limit }: { entries: LeaderboardEntry[]; limit?: number }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const shown = limit ? entries.slice(0, limit) : entries;
  return (
    <View style={styles.list}>
      {shown.map((e) => (
        <Pressable
          key={e.user_id}
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: e.user_id } })}
          accessibilityRole="button"
          accessibilityLabel={t('leaderboard.rowA11y', {
            rank: e.rank,
            name: e.is_me ? t('leaderboard.you') : e.display_name,
            xp: formatNumber(e.xp),
          })}
          style={({ pressed }) => [styles.row, e.is_me && styles.me, pressed && styles.pressed]}
        >
          <AppText style={[styles.rank, e.rank <= 3 && styles.top]}>{e.rank}</AppText>
          <Avatar name={e.display_name} path={e.avatar_path} size={36} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong" numberOfLines={1}>
              {e.is_me ? t('leaderboard.you') : e.display_name}
            </AppText>
            {e.current_streak > 0 ? (
              <View style={styles.streak}>
                <Flame size={12} color={colors.warm} />
                <AppText variant="label">{e.current_streak}</AppText>
              </View>
            ) : null}
          </View>
          <AppText variant="bodyStrong">{formatNumber(e.xp)} XP</AppText>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  list: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.button,
  },
  me: { backgroundColor: colors.tint },
  pressed: { opacity: 0.6 },
  rank: {
    width: 24,
    textAlign: 'center',
    fontFamily: fonts.headingBold,
    fontSize: 16,
    color: colors.muted,
  },
  top: { color: colors.text },
  flex: { flex: 1, gap: 2 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 2 },
}));
