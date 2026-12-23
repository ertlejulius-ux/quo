import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { MoreHorizontal, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Share, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { type GroupPerson, leaveGroup, removeFromGroup, renameGroup } from '@/api/groups';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { Pressable } from '@/components/Pressable';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { SubScreen } from '@/components/SubScreen';
import { TextField } from '@/components/TextField';
import { useGroup } from '@/hooks/choices';
import { useSafetyActions } from '@/hooks/useSafetyActions';
import { errorMessage } from '@/lib/errors';
import { goBack } from '@/lib/nav';
import { useUserId } from '@/store/session';
import { fonts, layout, makeStyles, radius, spacing, useColors } from '@/theme';

export default function GroupScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useUserId();
  const queryClient = useQueryClient();
  const query = useGroup(id);
  const safety = useSafetyActions();
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const g = query.data;
  if (!g) {
    return (
      <SubScreen title={t('groups.title')}>
        {query.isError ? <ErrorView error={query.error} onRetry={() => query.refetch()} /> : <LoadingView />}
      </SubScreen>
    );
  }

  async function run(action: () => Promise<void>, then?: () => void) {
    setBusy(true);
    try {
      await action();
      then?.();
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const onLeave = () => Alert.alert(t('groups.leaveAsk', { name: g.name }), t(g.is_owner ? 'groups.leaveOwner' : 'groups.leaveText'), [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('groups.leave'), style: 'destructive', onPress: () => run(() => leaveGroup(g.id), goBack) },
  ]);

  const onPerson = (p: GroupPerson) => safety.openMenu(p.display_name, [
    { label: t('today.openProfile'), onPress: () => router.push({ pathname: '/user/[id]', params: { id: p.id } }) },
    ...(g.is_owner ? [{ label: t('groups.remove'), destructive: true, onPress: () => run(() => removeFromGroup(g.id, p.id)) }] : []),
    { label: t('report.user'), onPress: () => safety.openReport('user', p.id) },
    { label: t('block.action'), destructive: true, onPress: () => safety.confirmBlock(p.id, p.display_name) },
  ]);

  return (
    <SubScreen title={g.name}>
      <AppText variant="secondary">
        {t(g.kind === 'city' ? 'groups.aboutCity' : 'groups.aboutPrivate', { count: g.members })}
      </AppText>

      {g.kind === 'private' && g.code ? (
        <View style={styles.invite}>
          <AppText variant="label">{t('groups.code')}</AppText>
          <AppText style={styles.code} selectable accessibilityLabel={g.code.split('').join(' ')}>{g.code}</AppText>
          <Button title={t('groups.share')} icon={<Share2 size={18} color={colors.onDeep} />}
            onPress={() => { Share.share({ message: t('groups.shareText', { name: g.name, code: g.code }) }).catch(() => {}); }} />
        </View>
      ) : null}

      {g.is_owner ? (
        name === null ? <Button title={t('groups.rename')} variant="ghost" onPress={() => setName(g.name)} /> : (
          <View style={styles.form}>
            <TextField label={t('groups.name')} value={name} onChangeText={setName} maxLength={40} autoFocus />
            <Button title={t('common.save')} loading={busy} disabled={name.trim().length < 2} onPress={() => run(() => renameGroup(g.id, name), () => setName(null))} />
          </View>
        )
      ) : null}

      {g.people?.length ? (
        <View>
          {g.people.map((p) => (
            <View key={p.id} style={styles.person}>
              <Pressable style={styles.personMain} accessibilityRole="button" onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })}>
                <Avatar name={p.display_name} path={p.avatar_path} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" numberOfLines={1}>{p.id === me ? t('feed.you') : p.display_name}</AppText>
                  <AppText variant="label" numberOfLines={1}>{p.is_owner ? t('groups.owner') : `@${p.username}`}</AppText>
                </View>
              </Pressable>
              {p.id === me ? null : (
                <IconButton icon={<MoreHorizontal size={22} color={colors.muted} />} onPress={() => onPerson(p)} accessibilityLabel={t('friends.optionsA11y', { name: p.display_name })} />
              )}
            </View>
          ))}
        </View>
      ) : null}

      <Button title={t('groups.leave')} variant="danger" loading={busy} onPress={onLeave} />
      <ActionSheet visible={!!safety.sheet} title={safety.sheet?.title} options={safety.sheet?.options ?? []} onClose={safety.closeSheet} />
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  invite: { gap: spacing.md, padding: spacing.xl, borderRadius: radius.card, backgroundColor: colors.surface },
  code: { fontFamily: fonts.headingBold, fontSize: 30, lineHeight: 36, letterSpacing: 4, color: colors.text },
  form: { gap: spacing.md },
  person: { flexDirection: 'row', alignItems: 'center', minHeight: 64, borderBottomWidth: 1, borderBottomColor: colors.line },
  personMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.minTouchSize },
  flex: { flex: 1 },
}));
