import { feedback } from '@/lib/haptics';
import { GlassSurface } from './GlassSurface';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View, type ViewStyle } from 'react-native';
import { Pressable } from '@/components/Pressable';

import { type Colors, layout, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';

type Variant = 'primary' | 'secondary' | 'ghost' | 'ghostLight' | 'light' | 'danger';

type Props = {
  title: string;
  cue?: 'start' | 'tap' | 'tick' | 'none';
  onPress: () => void;
  variant?: Variant;
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityHint?: string;
};

const getVariantStyles = (colors: Colors): Record<Variant, { bg: string; fg: string; border: string }> => ({
  primary: { bg: colors.brand, fg: colors.onDeep, border: colors.brand },
  secondary: { bg: colors.surface, fg: colors.text, border: colors.line },
  ghost: { bg: 'transparent', fg: colors.text, border: 'transparent' },
  ghostLight: { bg: 'transparent', fg: colors.onDeep, border: 'transparent' }, // on dark cards
  light: { bg: colors.onDeep, fg: colors.accentDeep, border: colors.onDeep }, // on dark cards
  danger: { bg: colors.surface, fg: colors.warm, border: colors.warm },
});

export function Button({
  title,
  cue,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  style,
  accessibilityHint,
}: Props) {
  const colors = useColors();
  const v = getVariantStyles(colors)[variant];
  // Buttons sit in the content layer: solid, never glass (glass is for floating controls).
  const glass = false;
  const tinted = variant === 'primary' || variant === 'light';
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={() => {
        const sound = cue ?? (variant === 'primary' || variant === 'light' ? 'tap' : 'tick');
        if (sound !== 'none') feedback(sound);
        onPress();
      }}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: v.bg, borderColor: v.border },
        (variant === 'ghost' || variant === 'ghostLight') && styles.ghost,
        (pressed || inactive) && styles.dimmed,
        style,
        glass && { backgroundColor: 'transparent', borderWidth: 0, borderRadius: 25 },
      ]}
    >
      {glass && <GlassSurface radius={25} tint={tinted ? v.bg : undefined} />}
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={styles.row}>
          {icon}
          <AppText variant="bodyStrong" style={{ color: v.fg, flexShrink: 1, textAlign: "center" }}>
            {title}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: layout.buttonHeight,
    borderRadius: radius.button,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghost: {
    minHeight: layout.minTouchSize,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dimmed: {
    opacity: 0.6,
  },
});
