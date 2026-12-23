import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Modal, ScrollView, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { sendFriendRequest } from '@/api/social';
import { dayKey } from '@/api/vienna';
import { useFeed, useFriendSuggestions } from '@/hooks/queries';
import { errorMessage } from '@/lib/errors';
import { posterText } from '@/lib/tierColors';
import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { IconButton } from './IconButton';

type Person = { id: string; name: string; path: string | null };

// Friends who already did today's quest. Only friends show up: the feed never
// contains anyone else.
function useFriendsToday(day: string): Person[] | null {
  const feed = useFeed();
  if (!feed.data) return null;
  const people = new Map<string, Person>();
  for (const item of feed.data.pages.flat()) {
    if (item.is_own || dayKey(Date.parse(item.created_at)) !== day || people.has(item.user_id)) continue;
    people.set(item.user_id, { id: item.user_id, name: item.display_name, path: item.avatar_path });
  }
  return [...people.values()];
}

const SHOWN = 5;

// The stack of profile pictures inside the quest poster. Tap to see who it is
// and to find more friends.
export function FriendsStack({ day }: { day: string | undefined }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const list = useFriendsToday(day ?? '');
  const [open, setOpen] = useState(false);
  // In the evening it would only make people feel bad.
  if (!list?.length || new Date().getHours() >= 18) return null; // nobody yet: say nothing

  const label = list.length === 1
    ? t('today.friendsOne', { name: list[0].name })
    : list.length === 2
    ? t('today.friendsTwo', { name: list[0].name, other: list[1].name })
    : t('today.friendsMore', { name: list[0].name, others: list.length - 1 });

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={t('today.friendsA11y')}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
      >
          <View style={styles.stack}>
            {list.slice(0, SHOWN).map((p, i) => (
              <View key={p.id} style={[styles.ring, i > 0 && { marginLeft: -12 }]}>
                <Avatar name={p.name} path={p.path} size={34} />
              </View>
            ))}
          </View>
        <AppText variant="secondary" style={styles.label}>{label}</AppText>
      </Pressable>
      {open ? <FriendsSheet people={list} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function FriendsSheet({ people, onClose }: { people: Person[]; onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const suggestions = useFriendSuggestions();
  const userId = useUserId();
  const hidden = useSettingsStore((s) => (userId ? s.hiddenPeople[userId] : undefined));
  const offered = (suggestions.data ?? []).filter((s) => !hidden?.includes(s.id));
  const [busy, setBusy] = useState<string | null>(null);
  const [sent, setSent] = useState<string[]>([]);

  async function add(id: string) {
    setBusy(id);
    try {
      await sendFriendRequest(id);
      // The row stays and says "Angefragt". It is gone the next time the list loads.
      setSent((list) => [...list, id]);
      void queryClient.invalidateQueries({ queryKey: ['friends'] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <AppText variant="title" accessibilityRole="header" style={styles.flex}>{t('today.friendsSheet')}</AppText>
          <IconButton icon={<X size={22} color={colors.text} />} accessibilityLabel={t('today.close')} onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={styles.sheetContent}>
          {people.length ? (
            people.map((p) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={`${p.name}. ${t('today.openProfile')}`}
                onPress={() => { onClose(); router.push({ pathname: '/user/[id]', params: { id: p.id } }); }}
                style={styles.person}
              >
                <Avatar name={p.name} path={p.path} size={44} />
                <AppText variant="bodyStrong" style={styles.flex}>{p.name}</AppText>
              </Pressable>
            ))
          ) : (
            <AppText variant="secondary">{t('today.friendsSheetEmpty')}</AppText>
          )}

          <AppText variant="heading" accessibilityRole="header" style={styles.sectionTitle}>
            {t('today.suggestionsTitle')}
          </AppText>
          {offered.length ? (
            offered.map((s) => (
              <View key={s.id} style={styles.person}>
                <Avatar name={s.display_name} size={44} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{s.display_name}</AppText>
                  <AppText variant="label">{t('userProfile.mutual', { count: s.mutual_count })}</AppText>
                </View>
                {sent.includes(s.id) ? (
                  <AppText variant="label">{t('today.requested')}</AppText>
                ) : (
                  <Button title={t('today.addFriend')} onPress={() => add(s.id)} loading={busy === s.id} style={styles.small} />
                )}
              </View>
            ))
          ) : (
            <AppText variant="secondary">{t('today.suggestionsEmpty')}</AppText>
          )}
          <Button
            variant="secondary"
            title={t('today.findFriends')}
            onPress={() => { onClose(); router.push('/friends/add'); }}
          />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  stack: { flexDirection: 'row', alignItems: 'center' },
  ring: { borderWidth: 2, borderColor: posterText.strong, borderRadius: 20, backgroundColor: colors.bg },
  label: { flex: 1, color: posterText.soft },
  flex: { flex: 1 },
  sheet: { flex: 1, backgroundColor: colors.bg },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
  },
  sheetContent: { padding: layout.screenPadding, gap: spacing.lg },
  sectionTitle: { marginTop: spacing.md },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52 },
  small: { alignSelf: 'center', paddingHorizontal: spacing.lg },
}));
