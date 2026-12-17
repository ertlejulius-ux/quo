import { Flame } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, radius, spacing, fonts } from '@/theme';

import { CountUp } from './CountUp';

type Props = { streak: number; atRisk?: boolean };

export function StreakPill({ streak, atRisk = false }: Props) {
  const { t } = useTranslation();
  return (
    <View
      accessible
      accessibilityLabel={t('today.streakA11y', { count: streak })}
      style={[styles.pill, atRisk && styles.atRisk]}
    >
      <Flame size={18} color={colors.terracotta} strokeWidth={2} />
      <CountUp value={streak} variant="bodyStrong" style={styles.number} />
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  atRisk: {
    borderColor: colors.terracotta,
  },
  number: {
    fontFamily: fonts.headingBold,
    color: colors.ink,
  },
});
