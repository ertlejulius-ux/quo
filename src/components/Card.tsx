import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { makeStyles, radius, spacing } from '@/theme';

type Props = {
  children: ReactNode;
  index?: number;
  dashed?: boolean; // e.g. the Easy quest
  dark?: boolean; // dark olive, e.g. the duel card
  style?: ViewStyle;
};

export function Card({ children, dashed = false, dark = false, style }: Props) {
  const styles = useStyles();
  return (
    <View
      style={[styles.card, dashed && styles.dashed, dark && styles.dark, style]}
    >
      {children}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.xl,
    gap: spacing.md,
  },
  dashed: {
    borderStyle: 'dashed',
    borderColor: colors.muted,
    backgroundColor: 'transparent',
  },
  dark: {
    backgroundColor: colors.accentDeep,
    borderColor: colors.accentDeep,
  },
}));
