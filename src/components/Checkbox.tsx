import { Check } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';

import { layout, makeStyles, spacing, useColors } from '@/theme';

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  accessibilityLabel: string;
  children: ReactNode; // the label, may contain links
};

export function Checkbox({ checked, onChange, accessibilityLabel, children }: Props) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onChange(!checked)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={accessibilityLabel}
        hitSlop={8}
        style={styles.touch}
      >
        <View style={[styles.box, checked && styles.boxChecked]}>
          {checked ? <Check size={16} color={colors.bg} strokeWidth={2.5} /> : null}
        </View>
      </Pressable>
      <View style={styles.label}>{children}</View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  touch: {
    width: layout.minTouchSize,
    height: layout.minTouchSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: {
    backgroundColor: colors.text,
  },
  label: {
    flex: 1,
  },
}));
