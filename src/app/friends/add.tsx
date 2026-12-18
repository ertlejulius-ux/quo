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
import { LoadingView } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { useFriendSuggestions, useFriends, useUserSearch } from '@/hooks/queries';
import { useSafetyActions } from '@/hooks/useSafetyActions';
import { errorMessage } from '@/lib/errors';
import { useFlag } from '@/store/remote';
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
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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

        {query.trim().length < 2 && (suggestions.data?.length ?? 0) > 0 ? (
          <View style={styles.section}>
            <AppText variant="heading" accessibilityRole="header">
              {t('friends.suggestions')}
            </AppText>
            {suggestions.data!.map((s) => (
              <View key={s.id} style={styles.row}>
                <Avatar name={s.display_name} size={44} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{s.display_name}</AppText>
                  <AppText variant="label">{t('userProfile.mutual', { count: s.mutual_count })}</AppText>
                </View>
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
          ) : (search.data ?? []).length === 0 ? (
            <AppText variant="secondary">{t('friends.noResults')}</AppText>
          ) : (
            (search.data ?? []).map((user) => (
              <View key={user.id} style={styles.row}>
                <Avatar name={user.display_name} size={44} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{user.display_name}</AppText>
                  <AppText variant="label">@{user.username}</AppText>
                </View>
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
                <Avatar name={f.display_name} path={f.avatar_path} size={44} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{f.display_name}</AppText>
                  <AppText variant="label">@{f.username}</AppText>
                </View>
                <Button title={t('friends.cancelRequest')} variant="ghost" onPress={() => onCancelRequest(f)} />
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.section}>
          <AppText variant="heading" accessibilityRole="header">
            {t('friends.myFriends', { count: myFriends.length })}
          </AppText>
          {myFriends.length === 0 ? (
            <AppText variant="secondary">{t('friends.noFriendsYet')}</AppText>
          ) : (
            myFriends.map((f) => (
              <View key={f.friendship_id} style={styles.row}>
                <Avatar name={f.display_name} path={f.avatar_path} size={44} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{f.display_name}</AppText>
                  <AppText variant="label">
                    {t('friends.friendMeta', { level: f.level, count: f.current_streak })}
                  </AppText>
                </View>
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
