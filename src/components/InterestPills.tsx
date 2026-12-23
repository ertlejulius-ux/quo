import { Brush, Dumbbell, HandCoins, Leaf, type LucideIcon, Music, Palette, PartyPopper, Utensils } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { type Interest, interests } from '@/api/choices';
import { feedback } from '@/lib/haptics';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Pressable';

const icons: Record<Interest, LucideIcon> = {
  music: Music, food: Utensils, art: Palette, sport: Dumbbell, nature: Leaf, party: PartyPopper, free: HandCoins, creative: Brush,
};

export function InterestPills({ value, onChange }: { value: Interest[]; onChange: (next: Interest[]) => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View style={styles.wrap}>
      {interests.map((id) => {
        const on = value.includes(id);
        const Icon = icons[id];
        const color = on ? colors.onDeep : colors.text;
        return (
          <Pressable key={id} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
            onPress={() => { feedback('tick'); onChange(on ? value.filter((x) => x !== id) : [...value, id]); }}
            style={[styles.pill, on && styles.on]}>
            <Icon size={18} color={color} strokeWidth={1.8} />
            <AppText variant="bodyStrong" style={{ color }}>{t(`interests.${id}`)}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: layout.minTouchSize,
    paddingHorizontal: spacing.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface,
  },
  on: { backgroundColor: colors.brand, borderColor: colors.brand },
}));
