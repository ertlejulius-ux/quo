import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { AppText } from './AppText';

type Props = {
  label: string;
  description?: string;
  onPress?: () => void;
  value?: boolean; // shows a switch when set
  onValueChange?: (value: boolean) => void;
  right?: ReactNode;
  destructive?: boolean;
};

export function SettingsRow({ label, description, onPress, value, onValueChange, right, destructive }: Props) {
  const isSwitch = value !== undefined && onValueChange;
  const content = (
    <>
      <View style={styles.text}>
        <AppText variant="bodyStrong" style={destructive ? styles.destructive : undefined}>
          {label}
        </AppText>
        {description ? <AppText variant="secondary">{description}</AppText> : null}
      </View>
      {isSwitch ? (
        <Switch
          value={value}
          onValueChange={onValueChange}
          trackColor={{ true: colors.olive, false: colors.line }}
          thumbColor={colors.paper}
          accessibilityLabel={label}
        />
      ) : (
        (right ?? (onPress ? <ChevronRight size={20} color={colors.stone} /> : null))
      )}
    </>
  );

  if (isSwitch || !onPress) return <View style={styles.row}>{content}</View>;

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

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingVertical: spacing.sm,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    opacity: 0.6,
  },
  destructive: {
    color: colors.terracotta,
  },
});
