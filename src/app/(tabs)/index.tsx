import { useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { type Choices, declineFriendsQuest, resetChoices, setSickDay, takeFreeDay } from '@/api/choices';
import { AnnouncementBanner } from '@/components/AnnouncementBanner';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { LockEscape } from '@/components/LockEscape';
import { NotificationBell } from '@/components/NotificationBell';
import { Pressable } from '@/components/Pressable';
import { QuestStack } from '@/components/QuestStack';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { WeekRing } from '@/components/WeekRing';
import { WeekSheet } from '@/components/WeekSheet';
import { useChoices, useSetChoices } from '@/hooks/choices';
import { useLanguage, useMyProfile, useProgress } from '@/hooks/queries';
import { useLock } from '@/hooks/useLock';
import { useReminderSync } from '@/hooks/useReminderSync';
import { errorMessage } from '@/lib/errors';
import { freeTime } from '@/lib/freeTime';
import { feedback } from '@/lib/haptics';
import { useHome } from '@/lib/home';
import { lockSupported } from '@/store/lock';
import { useAnnouncements, useFlag, useRemoteStore } from '@/store/remote';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

export default function TodayScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const day = useChoices();
  const profile = useMyProfile().data;
  const unread = useProgress().data?.unread_notifications ?? 0;
  const inboxEnabled = useFlag('notifications_inbox');
  useReminderSync();

  const header = (
    <View style={styles.header}>
      {inboxEnabled ? <NotificationBell unread={unread} /> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={t('tabs.profile')} hitSlop={6} onPress={() => router.push('/profile')}
        style={({ pressed }) => pressed && { opacity: 0.6 }}>
        <Avatar name={profile?.display_name ?? '?'} path={profile?.avatar_path} size={36} />
      </Pressable>
    </View>
  );
  return (
    <Screen title={t('today.title')} headerRight={header} scroll={false}>
      {day.data ? <Day data={day.data} onReload={() => day.refetch()} />
        : day.isError ? <><ErrorView error={day.error} onRetry={() => day.refetch()} /><LockEscape /></>
        : <LoadingView />}
    </Screen>
  );
}

function Day({ data, onReload }: { data: Choices; onReload: () => Promise<unknown> }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const lang = useLanguage();
  const queryClient = useQueryClient();
  const setChoices = useSetChoices();
  const { home } = useHome();
  const lock = useLock();
  const [picked, setPicked] = useState<string>();
  const [week, setWeek] = useState(false);
  const [busy, setBusy] = useState(false);
  const announcements = useAnnouncements();
  const updateAvailable = useRemoteStore((s) => s.bootstrap?.update_available ?? false);
  const storeUrl = useRemoteStore((s) => s.bootstrap?.store_url ?? null);

  const full = data.done >= data.max;
  // Both done: only what was done stays. Otherwise the first one that is still open is up.
  const cards = full ? data.cards.filter((c) => c.done) : data.cards;
  const current = cards.find((c) => c.quest.id === picked) ?? cards.find((c) => !c.done) ?? cards[0];
  const { minutes, later } = freeTime(data.time);
  const earns = data.rules.minutes;

  async function run(action: () => Promise<Choices>, then?: () => void) {
    setBusy(true);
    try {
      setChoices(await action());
      feedback('tick');
      then?.();
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const confirm = (title: string, text: string, yes: string, action: () => void) =>
    Alert.alert(title, text, [{ text: t('common.cancel'), style: 'cancel' }, { text: yes, onPress: action }]);

  async function onReset() {
    setBusy(true);
    try {
      await resetChoices();
      await Promise.all([onReload(), ...['feed', 'photoMap', 'myPhotos'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))]);
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const note = data.sick ? t('choice.sick') : data.bad_weather ? t('choice.badWeather') : null;
  const locked = lock.on && lock.status !== 'lost';
  // With the lock on, the phone knows what is really left.
  const timeLine = lock.status === 'paused' ? t('lock.paused')
    : lock.status === 'open' ? t('time.left', { count: lock.left })
    : !locked && minutes ? t('time.now', { count: minutes })
    : later ? t('time.later', { count: later.minutes })
    : full ? (locked && earns ? t('lock.usedUp') : null)
    : earns ? t('time.earn', { count: earns }) : null;
  // One thing at a time, the most important first.
  const missing = lock.status === 'lost' ? t('lock.lost')
    : lockSupported && !lock.on && data.rules.lock_wanted ? t('lock.missing')
    : !note && !home ? t('home.missing') : null;

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityHint={t('ring.title')} onPress={() => setWeek(true)}
        style={({ pressed }) => [styles.week, pressed && { opacity: 0.6 }]}>
        <WeekRing goal={data.week.goal} done={data.week.done} size={48} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{t('ring.progress', { done: data.week.done, count: data.week.goal })}</AppText>
          {timeLine ? <AppText variant="secondary">{timeLine}</AppText> : null}
        </View>
        <ChevronRight size={18} color={colors.muted} />
      </Pressable>

      {/* Fits on the page. Only a long quest on a small phone can be scrolled. */}
      <ScrollView style={styles.flex} contentContainerStyle={styles.stage} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
        {announcements.map((a) => <AnnouncementBanner key={a.id} announcement={a} />)}
        {note ? <AppText variant="secondary">{note}</AppText> : null}
        {missing ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/rules')} style={({ pressed }) => [styles.hint, pressed && { opacity: 0.6 }]}>
            <AppText variant="secondary" style={styles.flex}>{missing}</AppText>
            <ChevronRight size={16} color={colors.muted} />
          </Pressable>
        ) : null}
        {current ? (
          <QuestStack
            cards={cards}
            selected={current.quest.id}
            city={t(`cities.${data.city_id}`)}
            day={data.date}
            full={full}
            declining={busy}
            onSelect={setPicked}
            onStart={(id) => router.push({ pathname: '/quest/[id]', params: { id } })}
            onDecline={() => run(() => declineFriendsQuest(lang))}
          />
        ) : (
          <View style={styles.empty}><AppText variant="body">{t('errors.NO_QUESTS_AVAILABLE')}</AppText></View>
        )}
        {full ? <Button title={t('today.openFeed')} onPress={() => router.navigate('/friends')} /> : null}
        {updateAvailable && storeUrl ? <Button title={t('gate.updateButton')} variant="secondary" onPress={() => Linking.openURL(storeUrl)} /> : null}
        {data.test_mode && data.done > 0 ? <Button variant="ghost" title={t('today.testReset')} loading={busy} onPress={onReset} /> : null}
      </ScrollView>

      <WeekSheet
        visible={week}
        data={data}
        busy={busy}
        onClose={() => setWeek(false)}
        onFreeDay={() => confirm(t('ring.freeAsk'), t('ring.freeAskText', { count: earns }), t('ring.freeYes'), () => run(() => takeFreeDay(lang)))}
        onSick={() => confirm(t('ring.sickAsk'), t('ring.sickAskText'), t('ring.sickYes'), () => run(() => setSickDay(lang), () => { setPicked(undefined); setWeek(false); }))}
        onRules={() => { setWeek(false); router.push('/rules'); }}
      />
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  week: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 56 },
  stage: { flexGrow: 1, gap: spacing.md },
  hint: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: layout.minTouchSize,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.control, backgroundColor: colors.tint,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
}));
