import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Lock, MoreHorizontal } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import { respondFriendRequest, sendFriendRequest } from '@/api/social';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { SubScreen } from '@/components/SubScreen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useProfile, useSignedUrl } from '@/hooks/queries';
import { postClosesAt, useOpenPosts } from '@/hooks/useOpenPosts';
import { useSafetyActions } from '@/hooks/useSafetyActions';
import { formatDate } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { makeStyles, radius, spacing, useColors } from '@/theme';

// Someone else's profile. Strangers only see name and mutual friends;
// friends see how many quests someone did, and the recent ones.
export default function UserProfileScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const profile = useProfile(id);
  const safety = useSafetyActions();
  const [busy, setBusy] = useState(false);
  const own = profile.data?.relationship === 'self';
  const recent = useMemo(() => profile.data?.recent ?? [], [profile.data]);
  const openPosts = useOpenPosts(recent);
  const shownPosts = own ? recent : openPosts;

  if (profile.isPending) {
    return (
      <SubScreen title="">
        <LoadingView />
      </SubScreen>
    );
  }
  if (profile.isError) {
    return (
      <SubScreen title="">
        <ErrorView error={profile.error} onRetry={() => profile.refetch()} />
      </SubScreen>
    );
  }

  const p = profile.data;
  const isFriendOrSelf = p.relationship === 'friends' || p.relationship === 'self';

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['profile'] }),
        queryClient.invalidateQueries({ queryKey: ['friends'] }),
        queryClient.invalidateQueries({ queryKey: ['feed'] }),
      ]);
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function onMenu() {
    const options = [
      { label: t('report.user'), onPress: () => safety.openReport('user', p.id) },
      ...(p.relationship === 'friends'
        ? [{ label: t('friends.remove'), onPress: () => safety.confirmRemove(p.id, p.display_name) }]
        : []),
      { label: t('block.action'), destructive: true, onPress: () => safety.confirmBlock(p.id, p.display_name) },
    ];
    safety.openMenu(p.display_name, options);
  }

  return (
    <SubScreen title={p.relationship === 'self' ? t('profile.title') : ''}>
      <View style={styles.identity}>
        <Avatar name={p.display_name} path={p.avatar_path} size={80} />
        <View style={styles.flex}>
          <AppText variant="title">{p.display_name}</AppText>
          <AppText variant="secondary">@{p.username}</AppText>
          <AppText variant="label">
            {p.city_id ? `${t(`cities.${p.city_id}`)} · ` : ''}
            {t('profile.memberSince', { date: formatDate(new Date(p.member_since), { month: 'long', year: 'numeric' }) })}
          </AppText>
          {p.relationship !== 'self' && p.mutual_friends > 0 ? (
            <AppText variant="label">{t('userProfile.mutual', { count: p.mutual_friends })}</AppText>
          ) : null}
        </View>
        {p.relationship !== 'self' ? (
          <IconButton
            icon={<MoreHorizontal size={22} color={colors.muted} />}
            onPress={onMenu}
            accessibilityLabel={t('feed.moreA11y')}
          />
        ) : null}
      </View>

      {p.relationship === null ? (
        <Button title={t('friends.add')} loading={busy} onPress={() => run(() => sendFriendRequest(p.id))} />
      ) : p.relationship === 'request_sent' ? (
        <Button title={t('friends.statusSent')} variant="secondary" disabled onPress={() => {}} />
      ) : p.relationship === 'request_received' && p.friendship_id ? (
        <View style={styles.buttons}>
          <Button
            title={t('friends.accept')}
            loading={busy}
            onPress={() => run(() => respondFriendRequest(p.friendship_id!, true))}
            style={styles.flex}
          />
          <Button
            title={t('friends.decline')}
            variant="secondary"
            disabled={busy}
            onPress={() => run(() => respondFriendRequest(p.friendship_id!, false))}
            style={styles.flex}
          />
        </View>
      ) : null}

      {!isFriendOrSelf ? (
        <View style={styles.row}>
          <Lock size={18} color={colors.muted} />
          <AppText variant="secondary" style={styles.flex}>
            {t('userProfile.private')}
          </AppText>
        </View>
      ) : (
        <>
          <AppText variant="bodyStrong">{t('userProfile.questsDone', { count: p.quests_count ?? 0 })}</AppText>

          {shownPosts.length ? (
            <View style={styles.section}>
              <AppText variant="heading" accessibilityRole="header">
                {t('userProfile.recent')}
              </AppText>
              <View style={styles.grid}>
                {shownPosts.map((r) => (
                  <PhotoTile
                    closesAt={own ? undefined : postClosesAt(r.created_at)}
                    key={r.completion_id}
                    path={r.photo_back_path}
                    label={r.quest_title}
                    onPress={() => router.push({ pathname: '/completion/[id]', params: { id: r.completion_id } })}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </>
      )}

      <ActionSheet
        visible={!!safety.sheet}
        title={safety.sheet?.title}
        options={safety.sheet?.options ?? []}
        onClose={safety.closeSheet}
      />
    </SubScreen>
  );
}

function PhotoTile({ path, closesAt, label, onPress }: { path: string; closesAt?: number; label: string; onPress: () => void }) {
  const styles = useStyles();
  const { data: url } = useSignedUrl('proofs', path, closesAt);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.tile}>
      {url ? <Image source={{ uri: url }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  section: { gap: spacing.md, paddingTop: spacing.xl, borderTopWidth: 1, borderTopColor: colors.line },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '31.5%',
    aspectRatio: 3 / 4,
    borderRadius: radius.button,
    overflow: 'hidden',
    backgroundColor: colors.line,
  },
}));
