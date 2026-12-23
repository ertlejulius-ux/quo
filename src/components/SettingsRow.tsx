import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Switch, View } from 'react-native';
import { Pressable } from '@/components/Pressable';

import { makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';

type Props = {
  label: string;
  description?: string;
  onPress?: () => void;
  value?: boolean; // shows a switch when set
  onValueChange?: (value: boolean) => void;
  disabled?: boolean; // for a switch whose value is not loaded yet
  right?: ReactNode;
  destructive?: boolean;
};

export function SettingsRow({ label, description, onPress, value, onValueChange, disabled, right, destructive }: Props) {
  const styles = useStyles();
  const colors = useColors();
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
          disabled={disabled}
          onValueChange={onValueChange}
          trackColor={{ true: colors.accent, false: colors.line }}
          thumbColor={colors.surface}
          accessibilityLabel={label}
        />
      ) : (
        (right ?? (onPress ? <ChevronRight size={20} color={colors.muted} /> : null))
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

const useStyles = makeStyles((colors) => ({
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
    color: colors.warm,
  },
}));
