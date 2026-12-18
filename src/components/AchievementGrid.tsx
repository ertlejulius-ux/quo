import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Achievement } from '@/api/types';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { BadgeIcon } from './BadgeIcon';
import { ProgressBar } from './ProgressBar';

type Props = {
  achievements: Achievement[];
  showProgress?: boolean;
  limit?: number;
};

// Grid of badges: unlocked ones in olive, locked ones grey with progress.
export function AchievementGrid({ achievements, showProgress = true, limit }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const list = limit ? achievements.slice(0, limit) : achievements;
  return (
    <View style={styles.grid}>
      {list.map((a) => {
        const unlocked = !!a.unlocked_at;
        return (
          <View
            key={a.id}
            style={styles.item}
            accessible
            accessibilityLabel={`${a.title}. ${a.description}. ${
              unlocked ? t('achievements.unlocked') : t('achievements.progressA11y', { progress: a.progress, target: a.threshold })
            }`}
          >
            <View style={[styles.circle, unlocked ? styles.unlocked : styles.locked]}>
              <BadgeIcon name={a.icon} size={26} color={unlocked ? colors.onAccent : colors.muted} />
            </View>
            <AppText variant="label" numberOfLines={2} style={styles.title}>
              {a.title}
            </AppText>
            {showProgress && !unlocked ? (
              <View style={styles.progress}>
                <ProgressBar value={a.progress / Math.max(1, a.threshold)} height={4} accessibilityLabel="" />
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.lg,
  },
  item: {
    width: '25%',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: 2,
  },
  circle: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  unlocked: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  locked: {
    backgroundColor: colors.bg,
    borderColor: colors.line,
    borderStyle: 'dashed',
  },
  title: {
    textAlign: 'center',
  },
  progress: {
    alignSelf: 'stretch',
    paddingHorizontal: spacing.sm,
  },
}));
