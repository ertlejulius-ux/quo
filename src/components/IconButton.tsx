import { feedback } from '@/lib/haptics';
import { useGlassEnabled } from '@/lib/glass';
import { GlassSurface } from './GlassSurface';
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Pressable } from '@/components/Pressable';

import { layout, radius } from '@/theme';

type Props = {
  icon: ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  plain?: boolean;
  floating?: boolean; // floats above content: may use glass
  disabled?: boolean;
};

// Icon-only button with a 44x44 touch area and a screen reader label.
export function IconButton({ icon, onPress, accessibilityLabel, disabled, plain, floating }: Props) {
  // Glass only when the button floats above content (map, camera).
  const glassOn = useGlassEnabled();
  const glass = glassOn && !!floating;
  return (
    <Pressable
      onPress={() => { feedback('tick'); onPress(); }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={4}
      style={({ pressed }) => [styles.button, (pressed || disabled) && styles.pressed]}
    >
      {glass && !plain && <GlassSurface radius={22} />}
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: layout.minTouchSize,
    minHeight: layout.minTouchSize,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.5,
  },
});
