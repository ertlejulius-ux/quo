import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { sendFriendRequest } from '@/api/social';
import { useFriendSuggestions } from '@/hooks/queries';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { Pressable } from './Pressable';

const NOBODY: string[] = [];

// Friends of friends at the top of the feed. One tap asks them, the cross takes them away for good.
export function FriendSuggestions() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const user = useUserId();
  const hidden = useSettingsStore((s) => (user ? s.hiddenPeople[user] : undefined)) ?? NOBODY;
  const people = (useFriendSuggestions().data ?? []).filter((p) => !hidden.includes(p.id));
  const [busy, setBusy] = useState<string | null>(null);
  const [sent, setSent] = useState<string[]>([]);
  if (!user || !people.length) return null;

  // The card stays and says "Angefragt". It is gone the next time the feed loads.
  async function add(id: string) {
    setBusy(id);
    try {
      await sendFriendRequest(id);
      feedback('tick');
      setSent((list) => [...list, id]);
      void queryClient.invalidateQueries({ queryKey: ['friends'] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.wrap}>
      <AppText variant="bodyStrong" accessibilityRole="header">{t('friends.suggestions')}</AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.row} contentContainerStyle={styles.rowContent}>
        {people.map((p) => (
          <View key={p.id} style={styles.card}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('feed.openProfileA11y', { name: p.display_name })}
              onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })}
              style={({ pressed }) => [styles.person, pressed && { opacity: 0.6 }]}>
              <Avatar name={p.display_name} size={52} />
              <AppText variant="bodyStrong" numberOfLines={1}>{p.display_name}</AppText>
              <AppText variant="label" style={styles.mutual} numberOfLines={2}>{t('userProfile.mutual', { count: p.mutual_count })}</AppText>
            </Pressable>
            <Button title={t(sent.includes(p.id) ? 'friends.statusSent' : 'friends.add')} variant={sent.includes(p.id) ? 'ghost' : 'primary'}
              disabled={sent.includes(p.id) || busy !== null} loading={busy === p.id} onPress={() => add(p.id)} style={styles.button} />
            <Pressable accessibilityRole="button" accessibilityLabel={t('friends.hideSuggestion', { name: p.display_name })} style={styles.hide}
              onPress={() => { feedback('tick'); useSettingsStore.getState().hidePerson(user, p.id); }}>
              <X size={16} color={colors.muted} />
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { gap: spacing.sm },
  row: { flexGrow: 0, marginHorizontal: -layout.screenPadding },
  rowContent: { gap: spacing.sm, paddingHorizontal: layout.screenPadding },
  card: {
    width: 152, padding: spacing.md, gap: spacing.md, justifyContent: 'space-between',
    borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface,
  },
  person: { alignItems: 'center', gap: spacing.xs },
  mutual: { textAlign: 'center', color: colors.muted },
  button: { minHeight: 44, paddingHorizontal: spacing.sm },
  hide: { position: 'absolute', top: 0, right: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
}));
