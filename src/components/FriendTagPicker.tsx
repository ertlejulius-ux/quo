import { Check } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import type { Friend } from '@/api/types';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';

type Props = {
  friends: Friend[];
  selected: string[];
  max: number;
  onChange: (ids: string[]) => void;
  light?: boolean; // on the dark camera screen
};

// "Who was with you?" Tag up to `max` friends. If they tag you back on the
// same day, both get the co-op bonus.
export function FriendTagPicker({ friends, selected, max, onChange, light }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  if (friends.length === 0) return null;
  const fg = light ? colors.bg : colors.text;

  function toggle(id: string) {
    if (selected.includes(id)) onChange(selected.filter((x) => x !== id));
    else if (selected.length < max) onChange([...selected, id]);
  }

  return (
    <View style={styles.wrap}>
      <AppText variant="label" style={{ color: fg }}>
        {t('tags.title', { max })}
      </AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {friends.map((f) => {
          const on = selected.includes(f.user_id);
          const disabled = !on && selected.length >= max;
          return (
            <Pressable
              key={f.user_id}
              onPress={() => toggle(f.user_id)}
              disabled={disabled}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled }}
              accessibilityLabel={f.display_name}
              style={[styles.item, disabled && styles.disabled]}
            >
              <View style={[styles.ring, on && styles.ringOn]}>
                <Avatar name={f.display_name} path={f.avatar_path} size={44} />
                {on ? (
                  <View style={styles.check}>
                    <Check size={12} color={colors.onAccent} strokeWidth={3} />
                  </View>
                ) : null}
              </View>
              <AppText variant="label" numberOfLines={1} style={[styles.name, { color: fg }]}>
                {f.display_name}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { gap: spacing.sm, alignSelf: 'stretch' },
  row: { gap: spacing.md },
  item: { width: 60, alignItems: 'center', gap: 4 },
  disabled: { opacity: 0.4 },
  ring: { borderRadius: radius.pill, borderWidth: 2, borderColor: 'transparent', padding: 2 },
  ringOn: { borderColor: colors.accent },
  check: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { textAlign: 'center' },
}));
