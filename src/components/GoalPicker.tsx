import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { feedback } from '@/lib/haptics';
import { makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Pressable';

const goals = [2, 3, 4, 5, 6, 7];

// How many quests a week. The other days are off.
export function GoalPicker({ value, onChange }: { value: number; onChange: (goal: number) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {goals.map((goal) => {
        const on = goal === value;
        return (
          <Pressable key={goal} accessibilityRole="radio" accessibilityState={{ checked: on }}
            accessibilityLabel={t('rules.goalA11y', { count: goal })}
            onPress={() => { if (!on) { feedback('tick'); onChange(goal); } }}
            style={[styles.item, on && styles.on]}>
            <AppText variant="heading" style={on ? styles.onText : undefined}>{goal}</AppText>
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
