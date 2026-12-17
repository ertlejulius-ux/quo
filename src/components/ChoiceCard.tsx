import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Props = {
  title: string;
  description?: string;
  badge?: string;
  selected: boolean;
  onPress: () => void;
};

// A big selectable card (e.g. courage level, city).
export function ChoiceCard({ title, description, badge, selected, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={[badge, title, description].filter(Boolean).join(', ')}
      style={({ pressed }) => [
        styles.card,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.text}>
        {badge ? <AppText variant="label">{badge}</AppText> : null}
        <AppText variant="heading">{title}</AppText>
        {description ? <AppText variant="secondary">{description}</AppText> : null}
      </View>
      <View style={[styles.check, selected && styles.checkSelected]}>
        {selected ? <Check size={16} color={colors.sand} strokeWidth={2.5} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    minHeight: 88,
  },
  selected: {
    borderColor: colors.ink,
  },
  pressed: {
    opacity: 0.8,
  },
  text: {
    flex: 1,
    gap: spacing.xs,
  },
  check: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSelected: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
});
