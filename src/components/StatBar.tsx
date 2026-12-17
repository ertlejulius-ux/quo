import { StyleSheet, View } from 'react-native';

import { formatNumber } from '@/i18n/format';
import { colors, spacing } from '@/theme';

import { AppText } from './AppText';
import { ProgressBar } from './ProgressBar';

type Props = { label: string; value: number; max: number; color?: string };

export function StatBar({ label, value, max, color = colors.olive }: Props) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <AppText variant="bodyStrong">{label}</AppText>
        <AppText variant="secondary">{formatNumber(value)}</AppText>
      </View>
      <ProgressBar
        value={max > 0 ? value / max : 0}
        color={color}
        accessibilityLabel={`${label}: ${formatNumber(value)}`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
