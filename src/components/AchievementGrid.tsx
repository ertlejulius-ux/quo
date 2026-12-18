import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Achievement } from '@/api/types';
import { makeStyles, spacing } from '@/theme';

import { AppText } from './AppText';
import { Badge } from './Badge';

type Props = {
  achievements: Achievement[];
  showProgress?: boolean;
  limit?: number;
};

// Grid of badges: earned ones solid, locked ones as a dashed outline with progress text.
export function AchievementGrid({ achievements, showProgress = true, limit }: Props) {
  const styles = useStyles();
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
            <Badge icon={a.icon} earned={unlocked} />
            <AppText variant="label" numberOfLines={2} style={styles.title}>
              {a.title}
            </AppText>
            {showProgress ? (
              <AppText variant="label" style={unlocked ? styles.earned : undefined}>
                {unlocked ? t('achievements.earnedShort') : `${a.progress} / ${a.threshold}`}
              </AppText>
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
  title: {
    textAlign: 'center',
  },
  earned: {
    color: colors.accent,
  },
}));
