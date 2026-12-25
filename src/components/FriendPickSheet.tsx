import { Check, UsersRound } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useGroups } from '@/hooks/choices';
import { useFriends } from '@/hooks/queries';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { Pressable } from './Pressable';
import { Sheet } from './Sheet';

type Props = {
  visible: boolean;
  title: string;
  hint?: string;
  one?: boolean; // exactly one friend
  groups?: boolean; // a whole group can be picked too
  onClose: () => void;
  onSend: (friends: string[], group: string | null) => Promise<void>;
};

export function FriendPickSheet({ visible, title, onClose, ...rest }: Props) {
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      {visible ? <List onClose={onClose} {...rest} /> : null}
    </Sheet>
  );
}

function List({ hint, one, groups, onClose, onSend }: Omit<Props, 'visible' | 'title'>) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const friends = (useFriends().data ?? []).filter((f) => f.status === 'friends');
  const mine = (useGroups().data ?? []).filter((g) => g.joined && g.kind === 'private');
  const teams = groups ? mine : [];
  const [picked, setPicked] = useState<string[]>([]);
  const [group, setGroup] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function toggle(id: string) {
    feedback('tick');
    setPicked((now) => now.includes(id) ? now.filter((x) => x !== id) : one ? [id] : [...now, id]);
  }

  async function send() {
    setBusy(true);
    try {
      await onSend(picked, group);
      onClose();
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const row = (key: string, name: string, on: boolean, face: React.ReactNode, press: () => void) => (
    <Pressable key={key} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={name} onPress={press}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      {face}
      <AppText variant="bodyStrong" style={styles.flex} numberOfLines={1}>{name}</AppText>
      <View style={[styles.box, on && { backgroundColor: colors.accent, borderColor: colors.accent }]}>
        {on ? <Check size={14} color={colors.onAccent} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.list}>
        {hint ? <AppText variant="secondary">{hint}</AppText> : null}
        {teams.map((g) => row(g.id, g.name, group === g.id, <View style={styles.face}><UsersRound size={20} color={colors.text} /></View>,
          () => { feedback('tick'); setGroup(group === g.id ? null : g.id); }))}
        {friends.map((f) => row(f.user_id, f.display_name, picked.includes(f.user_id), <Avatar name={f.display_name} path={f.avatar_path} size={40} />, () => toggle(f.user_id)))}
        {!friends.length && !teams.length ? <AppText variant="body">{t('pick.none')}</AppText> : null}
      </ScrollView>
      <View style={styles.footer}>
        <Button title={t('pick.send')} onPress={send} loading={busy} disabled={!picked.length && !group} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  list: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.lg, gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56 },
  face: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  box: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.sm, paddingBottom: spacing.md },
}));
