import { useGlassEnabled } from '@/lib/glass';
import { GlassSurface } from './GlassSurface';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fonts, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { FlameIcon } from './marks';

type Props = { streak: number; atRisk?: boolean };

// Streak in the header: the drawn flame, filled once the day is done, and the number.
// No warning colours and no pulsing: an open day is just an open day.
export function StreakPill({ streak, atRisk = false }: Props) {
  const styles = useStyles();
  const glass = useGlassEnabled();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View accessible accessibilityLabel={t('today.streakA11y', { count: streak })} style={styles.pill}>
      {glass && <GlassSurface radius={22} />}
      <FlameIcon size={22} color={colors.warm} filled={!atRisk && streak > 0} />
      <AppText variant="bodyStrong" style={styles.number}>{streak}</AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    minHeight: 44,
  },
  number: {
    fontFamily: fonts.headingBold,
    color: colors.warm,
    fontVariant: ['tabular-nums'],
  },
}));
