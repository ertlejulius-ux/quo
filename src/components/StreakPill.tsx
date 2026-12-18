import { Flame } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fonts, makeStyles, radius, spacing, useColors } from '@/theme';

import { CountUp } from './CountUp';

type Props = { streak: number; atRisk?: boolean };

export function StreakPill({ streak, atRisk = false }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View
      accessible
      accessibilityLabel={t('today.streakA11y', { count: streak })}
      style={[styles.pill, atRisk && styles.atRisk]}
    >
      <Flame size={18} color={colors.warm} strokeWidth={2} />
      <CountUp value={streak} variant="bodyStrong" style={styles.number} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  atRisk: {
    borderColor: colors.warm,
  },
  number: {
    fontFamily: fonts.headingBold,
    color: colors.text,
  },
}));
