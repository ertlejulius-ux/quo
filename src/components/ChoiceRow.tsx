import { View } from 'react-native';

import { feedback } from '@/lib/haptics';
import { makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Pressable';

type Props = { options: number[]; value: number; onChange: (value: number) => void; name: (value: number) => string };

// A row of numbers, one of them is chosen.
export function ChoiceRow({ options, value, onChange, name }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map((option) => {
        const on = option === value;
        return (
          <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={name(option)}
            onPress={() => { if (!on) { feedback('tick'); onChange(option); } }}
            style={[styles.item, on && styles.on]}>
            <AppText variant="heading" style={on ? styles.onText : undefined}>{option}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', gap: spacing.sm },
  item: {
    flex: 1, minHeight: 48, borderRadius: radius.control, borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
  },
  on: { backgroundColor: colors.brand, borderColor: colors.brand },
  onText: { color: colors.onDeep },
}));
