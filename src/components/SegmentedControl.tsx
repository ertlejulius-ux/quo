import { useGlassEnabled } from '@/lib/glass';
import { GlassSurface } from './GlassSurface';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';

import { makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  floating?: boolean; // floats above content: may use glass
  onGlass?: boolean; // sits on a glass panel: clear background
};

export function SegmentedControl<T extends string>({ options, value, onChange, floating, onGlass }: Props<T>) {
  const styles = useStyles();
  // Glass only when it floats; on a glass panel it stays clear (no glass on glass).
  const glassOn = useGlassEnabled();
  const glass = glassOn && !!floating && !onGlass;
  return (
    <View style={[styles.row, (glass || onGlass) && { backgroundColor: 'transparent', borderColor: 'transparent' }]} accessibilityRole="tablist">
      {glass && <GlassSurface radius={23} />}
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityState={{ selected }}
            style={[styles.item, selected && styles.selected]}
          >
            <AppText variant="label" style={selected ? styles.selectedText : undefined}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 3,
  },
  item: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  selected: {
    backgroundColor: colors.text,
  },
  selectedText: {
    color: colors.bg,
  },
}));
