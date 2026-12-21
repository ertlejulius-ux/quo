import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { dayKey } from '@/api/vienna';
import { useFeed } from '@/hooks/queries';
import { makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';

const SHOWN = 5;

// Who of your friends has already done today's quest. Only people you are
// friends with show up: the feed never contains anyone else.
export function FriendsToday({ day }: { day: string }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const feed = useFeed();
  if (!feed.data) return null;

  const people = new Map<string, { id: string; name: string; path: string | null }>();
  for (const item of feed.data.pages.flat()) {
    if (item.is_own || dayKey(Date.parse(item.created_at)) !== day || people.has(item.user_id)) continue;
    people.set(item.user_id, { id: item.user_id, name: item.display_name, path: item.avatar_path });
  }
  const list = [...people.values()];
  const label = !list.length
    ? t('today.friendsNone')
    : list.length === 1
      ? t('today.friendsOne', { name: list[0].name })
      : t('today.friendsMore', { name: list[0].name, others: list.length - 1 });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t('today.friendsA11y')}
      onPress={() => router.navigate('/friends')}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      {list.length > 0 ? (
        <View style={styles.stack}>
          {list.slice(0, SHOWN).map((p, i) => (
            <View key={p.id} style={[styles.ring, { borderColor: colors.bg, marginLeft: i ? -12 : 0 }]}>
              <Avatar name={p.name} path={p.path} size={36} />
            </View>
          ))}
        </View>
      ) : null}
      <AppText variant="secondary" style={styles.label}>{label}</AppText>
    </Pressable>
  );
}

const useStyles = makeStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 },
  stack: { flexDirection: 'row', alignItems: 'center' },
  ring: { borderWidth: 2, borderRadius: 22 },
  label: { flex: 1 },
}));
