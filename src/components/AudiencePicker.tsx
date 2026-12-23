import { Check, Users } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Group } from '@/api/groups';
import { feedHours } from '@/api/places';
import { feedback } from '@/lib/haptics';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Pressable';

export type Audience = { friends: boolean; groups: string[] };

// Who sees this photo: friends, groups, or nobody else.
export function AudiencePicker({ groups, value, onChange, disabled }: { groups: Group[]; value: Audience; onChange: (next: Audience) => void; disabled?: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const strangers = groups.filter((g) => g.kind === 'city' && value.groups.includes(g.id));
  const toggle = (id: string) =>
    onChange({ ...value, groups: value.groups.includes(id) ? value.groups.filter((g) => g !== id) : [...value.groups, id] });
  return (
    <View style={styles.wrap}>
      <AppText variant="bodyStrong">{t('audience.title')}</AppText>
      <View style={styles.row}>
        <Choice label={t('friends.title')} on={value.friends} disabled={disabled} onPress={() => onChange({ ...value, friends: !value.friends })} />
        {groups.map((g) => <Choice key={g.id} label={g.name} on={value.groups.includes(g.id)} disabled={disabled} onPress={() => toggle(g.id)} />)}
      </View>
      <AppText variant="secondary">
        {strangers.length ? t('audience.strangers', { name: strangers.map((g) => g.name).join(', ') })
          : value.friends || value.groups.length ? t('audience.hours', { hours: feedHours() }) : t('audience.nobody')}
      </AppText>
    </View>
  );
}

function Choice({ label, on, onPress, disabled }: { label: string; on: boolean; onPress: () => void; disabled?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const color = on ? colors.onDeep : colors.text;
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled }} disabled={disabled}
      onPress={() => { feedback('tick'); onPress(); }} style={[styles.pill, on && styles.on]}>
      {on ? <Check size={16} color={color} strokeWidth={2.5} /> : <Users size={16} color={color} />}
      <AppText variant="bodyStrong" style={{ color, flexShrink: 1 }} numberOfLines={1}>{label}</AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: layout.minTouchSize, maxWidth: '100%',
    paddingHorizontal: spacing.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface,
  },
  on: { backgroundColor: colors.brand, borderColor: colors.brand },
}));
