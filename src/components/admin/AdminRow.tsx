import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';

import { makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from '../AppText';

type Props = {
  title: string;
  subtitle?: string | null;
  meta?: string | null;
  left?: ReactNode;
  right?: ReactNode;
  muted?: boolean;
  onPress?: () => void;
};

export function AdminRow({ title, subtitle, meta, left, right, muted, onPress }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const content = (
    <>
      {left}
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={2} style={muted ? styles.muted : undefined}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="secondary" numberOfLines={3}>
            {subtitle}
          </AppText>
        ) : null}
        {meta ? <AppText variant="label">{meta}</AppText> : null}
      </View>
      {right ?? (onPress ? <ChevronRight size={20} color={colors.muted} /> : null)}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.line,
  },
  text: { flex: 1, gap: 2 },
  muted: { color: colors.muted },
  pressed: { opacity: 0.6 },
}));
