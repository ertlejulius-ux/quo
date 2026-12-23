import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Gift, MoreHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { removeFriend, sendFriendRequest } from '@/api/social';
import type { Friend, UserSearchResult } from '@/api/types';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { IconButton } from '@/components/IconButton';
import { ModalHeader } from '@/components/ModalHeader';
import { Pressable } from '@/components/Pressable';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { useFriendSuggestions, useFriends, useUserSearch } from '@/hooks/queries';
import { useSafetyActions } from '@/hooks/useSafetyActions';
import { errorMessage } from '@/lib/errors';
import { useFlag } from '@/store/remote';
import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { layout, makeStyles, spacing, useColors } from '@/theme';

export default function AddFriendScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const search = useUserSearch(query);
  const friends = useFriends();
  const safety = useSafetyActions();
  const [busyId, setBusyId] = useState<string | null>(null);
  const suggestions = useFriendSuggestions();
  const userId = useUserId();
  const hidden = useSettingsStore((s) => (userId ? s.hiddenPeople[userId] : undefined));
  const offered = (suggestions.data ?? []).filter((s) => !hidden?.includes(s.id));
  const invitesEnabled = useFlag('invites');

  async function onAdd(user: Pick<UserSearchResult, 'id'>) {
    setBusyId(user.id);
    try {
      await sendFriendRequest(user.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['search'] }),
        queryClient.invalidateQueries({ queryKey: ['friends'] }),
        queryClient.invalidateQueries({ queryKey: ['suggestions'] }),
      ]);
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  async function onCancelRequest(friend: Friend) {
    try {
      await removeFriend(friend.user_id);
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      queryClient.invalidateQueries({ queryKey: ['search'] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }

  function onFriendMenu(friend: Friend) {
    safety.openMenu(friend.display_name, [
      { label: t('friends.remove'), onPress: () => safety.confirmRemove(friend.user_id, friend.display_name) },
      { label: t('report.user'), onPress: () => safety.openReport('user', friend.user_id) },
      {
        label: t('block.action'),
        destructive: true,
        onPress: () => safety.confirmBlock(friend.user_id, friend.display_name),
      },
    ]);
  }

  const myFriends = (friends.data ?? []).filter((f) => f.status === 'friends');
  const sent = (friends.data ?? []).filter((f) => f.status === 'request_sent');

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <ModalHeader title={t('friends.addTitle')} />
        <TextField
          label={t('friends.searchLabel')}
          placeholder={t('friends.searchPlaceholder')}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />

        {invitesEnabled ? (
          <Button
            title={t('invite.openButton')}
            variant="secondary"
            icon={<Gift size={18} color={colors.text} />}
            onPress={() => router.push('/invite-friends')}
          />
        ) : null}

        {query.trim().length < 2 && offered.length > 0 ? (
          <View style={styles.section}>
            <AppText variant="heading" accessibilityRole="header">
              {t('friends.suggestions')}
            </AppText>
            {offered.map((s) => (
              <View key={s.id} style={styles.row}>
                <Person id={s.id} name={s.display_name} line={t('userProfile.mutual', { count: s.mutual_count })} />
                <Button
                  title={t('friends.add')}
                  onPress={() => onAdd(s)}
                  loading={busyId === s.id}
                  style={styles.smallButton}
                />
              </View>
            ))}
          </View>
        ) : null}

        {query.trim().length >= 2 ? (
          search.isPending ? (
            <LoadingView />
          ) : search.isError ? (
            <ErrorView error={search.error} onRetry={() => search.refetch()} />
          ) : (search.data ?? []).length === 0 ? (
            <AppText variant="secondary">{t('friends.noResults')}</AppText>
          ) : (
            (search.data ?? []).map((user) => (
              <View key={user.id} style={styles.row}>
                <Person id={user.id} name={user.display_name} line={`@${user.username}`} />
                {user.friendship_status === 'friends' ? (
                  <Chip label={t('friends.statusFriends')} tone="olive" />
                ) : user.friendship_status === 'request_sent' ? (
                  <Chip label={t('friends.statusSent')} tone="outline" />
                ) : (
                  <Button
                    title={user.friendship_status === 'request_received' ? t('friends.accept') : t('friends.add')}
                    onPress={() => onAdd(user)}
                    loading={busyId === user.id}
                    style={styles.smallButton}
                  />
                )}
              </View>
            ))
          )
        ) : null}

        {sent.length > 0 ? (
          <View style={styles.section}>
            <AppText variant="heading" accessibilityRole="header">
              {t('friends.sentRequests')}
            </AppText>
            {sent.map((f) => (
              <View key={f.friendship_id} style={styles.row}>
                <Person id={f.user_id} name={f.display_name} line={`@${f.username}`} path={f.avatar_path} />
                <Button title={t('friends.cancelRequest')} variant="ghost" onPress={() => onCancelRequest(f)} />
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.section}>
          {friends.data ? (
            <AppText variant="heading" accessibilityRole="header">
              {t('friends.myFriends', { count: myFriends.length })}
            </AppText>
          ) : null}
          {friends.isError && !friends.data ? <ErrorView error={friends.error} onRetry={() => friends.refetch()} />
          : friends.isPending ? <LoadingView />
          : myFriends.length === 0 ? (
            <AppText variant="secondary">{t('friends.noFriendsYet')}</AppText>
          ) : (
            myFriends.map((f) => (
              <View key={f.friendship_id} style={styles.row}>
                <Person id={f.user_id} name={f.display_name} line={`@${f.username}`} path={f.avatar_path} />
                <IconButton
                  icon={<MoreHorizontal size={22} color={colors.muted} />}
                  onPress={() => onFriendMenu(f)}
                  accessibilityLabel={t('friends.optionsA11y', { name: f.display_name })}
                />
              </View>
            ))
          )}
        </View>
      </ScrollView>
      <ActionSheet
        visible={!!safety.sheet}
        title={safety.sheet?.title}
        options={safety.sheet?.options ?? []}
        onClose={safety.closeSheet}
      />
    </SafeAreaView>
  );
}

// Picture and name lead to the profile, where someone can also be reported or blocked.
function Person({ id, name, line, path }: { id: string; name: string; line: string; path?: string | null }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('feed.openProfileA11y', { name })}
      onPress={() => router.push({ pathname: '/user/[id]', params: { id } })} style={[styles.row, styles.flex]}>
      <Avatar name={name} path={path} size={44} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{name}</AppText>
        <AppText variant="label">{line}</AppText>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  flex: { flex: 1 },
  section: {
    gap: spacing.md,
    marginTop: spacing.md,
  },
  smallButton: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
  },
}));
