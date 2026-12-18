import type { ReactNode } from 'react';
import { type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { makeStyles, motion, radius, spacing } from '@/theme';

type Props = {
  children: ReactNode;
  index?: number; // position in a list, for a slightly delayed entrance
  dashed?: boolean; // e.g. the Easy quest
  dark?: boolean; // dark olive, e.g. the duel card
  style?: ViewStyle;
};

export function Card({ children, index = 0, dashed = false, dark = false, style }: Props) {
  const styles = useStyles();
  return (
    <Animated.View
      entering={motion.cardIn(index)}
      style={[styles.card, dashed && styles.dashed, dark && styles.dark, style]}
    >
      {children}
    </Animated.View>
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
