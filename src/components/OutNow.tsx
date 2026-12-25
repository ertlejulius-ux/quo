import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { Footprints } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Linking, Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fetchOutNow, goOut, type OutPerson, stopOut } from '@/api/together';
import { formatTime } from '@/i18n/format';
import { AppError, errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { getRoughLocation, requestLocationPermission } from '@/lib/location';
import { useFlag } from '@/store/remote';
import { useUserId } from '@/store/session';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { Pressable } from './Pressable';

export const outKey = ['outNow'];

// "I'm out": friends see it for two hours, and roughly where. Only after saying yes.
export function OutNow() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const userId = useUserId();
  const enabled = useFlag('out_now');
  const focused = useIsFocused();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const out = useQuery({ queryKey: [...outKey, userId], enabled: enabled && !!userId && focused, queryFn: fetchOutNow, refetchInterval: 60_000 });
  if (!enabled || !out.data) return null;
  const me = out.data.find((p) => p.is_me);
  const friends = out.data.filter((p) => !p.is_me);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      feedback('tick');
      await client.invalidateQueries({ queryKey: outKey });
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function show() {
    if (!(await requestLocationPermission())) throw new AppError('LOCATION_DENIED');
    const here = await Promise.race([getRoughLocation().catch(() => null), new Promise<null>((done) => setTimeout(() => done(null), 12_000))]);
    if (!here) throw new AppError('LOCATION_UNAVAILABLE');
    await goOut(here.latitude, here.longitude);
  }

  const ask = () => Alert.alert(t('out.askTitle'), t('out.askText'), [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('out.yes'), onPress: () => void run(show) },
  ]);

  const onMap = (p: OutPerson) => Linking.openURL(Platform.OS === 'ios'
    ? `https://maps.apple.com/?ll=${p.latitude},${p.longitude}&q=${encodeURIComponent(p.display_name)}`
    : `https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`).catch(() => {});

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Footprints size={20} color={me ? colors.accent : colors.text} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{me ? t('out.on', { time: formatTime(me.until) }) : t('out.button')}</AppText>
          {me ? null : <AppText variant="label">{t('out.hint')}</AppText>}
        </View>
        <Button title={t(me ? 'out.stop' : 'out.show')} variant="secondary" style={styles.action} loading={busy} onPress={me ? () => void run(stopOut) : ask} />
      </View>
      {friends.map((p) => (
        <Pressable key={p.user_id} accessibilityRole="button" accessibilityHint={t('out.map')} onPress={() => onMap(p)}
          style={({ pressed }) => [styles.row, styles.friend, pressed && { opacity: 0.6 }]}>
          <Avatar name={p.display_name} path={p.avatar_path} size={34} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong" numberOfLines={1}>{p.display_name}</AppText>
            <AppText variant="label" numberOfLines={1}>
              {p.district ? t('out.near', { place: p.district, time: formatTime(p.until) }) : t('out.until', { time: formatTime(p.until) })}
            </AppText>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  friend: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.xs },
  flex: { flex: 1 },
  action: { minHeight: 40, paddingHorizontal: spacing.lg },
}));
