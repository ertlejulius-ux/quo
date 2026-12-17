import type { ReactNode } from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { colors, motion, radius, spacing } from '@/theme';

type Props = {
  children: ReactNode;
  index?: number; // position in a list, for a slightly delayed entrance
  dashed?: boolean; // e.g. the Easy quest
  dark?: boolean; // dark olive, e.g. the duel card
  style?: ViewStyle;
};

export function Card({ children, index = 0, dashed = false, dark = false, style }: Props) {
  return (
    <Animated.View
      entering={motion.cardIn(index)}
      style={[styles.card, dashed && styles.dashed, dark && styles.dark, style]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.paper,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.xl,
    gap: spacing.md,
  },
  dashed: {
    borderStyle: 'dashed',
    borderColor: colors.stone,
    backgroundColor: 'transparent',
  },
  dark: {
    backgroundColor: colors.oliveDark,
    borderColor: colors.oliveDark,
  },
});
