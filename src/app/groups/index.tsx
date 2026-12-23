import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, UsersRound } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { createGroup, type Group, joinGroup } from '@/api/groups';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Pressable } from '@/components/Pressable';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { SubScreen } from '@/components/SubScreen';
import { TextField } from '@/components/TextField';
import { useGroups } from '@/hooks/choices';
import { errorMessage } from '@/lib/errors';
import { makeStyles, spacing, useColors } from '@/theme';

// My groups, the ones of my city, and two ways to add one: make it or join with a code.
export default function GroupsScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const groups = useGroups();
  const { code: shared } = useLocalSearchParams<{ code?: string }>();
  const [name, setName] = useState('');
  const [code, setCode] = useState(shared ?? '');
  const [busy, setBusy] = useState<string | null>(null);

  async function run(key: string, action: () => Promise<Group>) {
    setBusy(key);
    try {
      const group = await action();
      setName('');
      setCode('');
      await queryClient.invalidateQueries({ queryKey: ['groups'] });
      router.push({ pathname: '/groups/[id]', params: { id: group.id } });
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const all = groups.data ?? [];
  const mine = all.filter((g) => g.joined);
  const city = all.filter((g) => !g.joined);
  return (
    <SubScreen title={t('groups.title')}>
      {groups.isPending ? <LoadingView /> : groups.isError ? <ErrorView error={groups.error} onRetry={() => groups.refetch()} /> : (
        <>
          {mine.length ? (
            <View>
              <AppText variant="heading" accessibilityRole="header">{t('groups.mine')}</AppText>
              {mine.map((g) => <Row key={g.id} group={g} onPress={() => router.push({ pathname: '/groups/[id]', params: { id: g.id } })} />)}
            </View>
          ) : null}
          {city.length ? (
            <View>
              <AppText variant="heading" accessibilityRole="header">{t('groups.city')}</AppText>
              <AppText variant="secondary">{t('groups.cityText')}</AppText>
              {city.map((g) => <Row key={g.id} group={g} busy={busy === g.id} onJoin={() => run(g.id, () => joinGroup({ id: g.id }))} />)}
            </View>
          ) : null}
          <View style={styles.form}>
            <AppText variant="heading" accessibilityRole="header">{t('groups.new')}</AppText>
            <TextField label={t('groups.name')} placeholder={t('groups.namePlaceholder')} value={name} onChangeText={setName} maxLength={40} hint={t('groups.newText')} />
            <Button title={t('groups.create')} disabled={name.trim().length < 2} loading={busy === 'new'} onPress={() => run('new', () => createGroup(name))} />
          </View>
          <View style={styles.form}>
            <AppText variant="heading" accessibilityRole="header">{t('groups.join')}</AppText>
            <TextField label={t('groups.code')} value={code} onChangeText={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              autoCapitalize="characters" autoCorrect={false} maxLength={8} />
            <Button title={t('groups.joinButton')} variant="secondary" disabled={code.length !== 8} loading={busy === 'code'} onPress={() => run('code', () => joinGroup({ code }))} />
          </View>
        </>
      )}
    </SubScreen>
  );
}

function Row({ group, onPress, onJoin, busy }: { group: Group; onPress?: () => void; onJoin?: () => void; busy?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const text = [t('groups.members', { count: group.members }), group.posts ? t('groups.posts', { count: group.posts }) : null].filter(Boolean).join(' · ');
  return (
    <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <View style={styles.icon}><UsersRound size={20} color={colors.accent} /></View>
      <View style={styles.flex}>
        <AppText variant="bodyStrong" numberOfLines={1}>{group.name}</AppText>
        <AppText variant="secondary">{text}</AppText>
      </View>
      {onJoin ? <Button title={t('groups.joinButton')} variant="secondary" loading={busy} onPress={onJoin} style={styles.small} /> : <ChevronRight size={18} color={colors.muted} />}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 68, borderBottomWidth: 1, borderBottomColor: colors.line },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  small: { minHeight: 44, paddingHorizontal: spacing.lg },
  form: { gap: spacing.md, paddingTop: spacing.lg },
}));
