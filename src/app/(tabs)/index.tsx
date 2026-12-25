import { useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, View, type ViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { type Choices, declineFriendsQuest, resetChoices, setSickDay, takeFreeDay, threeOf } from '@/api/choices';
import { inviteToQuest } from '@/api/together';
import { AnnouncementBanner } from '@/components/AnnouncementBanner';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { FriendPickSheet } from '@/components/FriendPickSheet';
import { LockEscape } from '@/components/LockEscape';
import { OutboxNote } from '@/components/OutboxNote';
import { QuestInvites } from '@/components/QuestInvites';
import { NotificationBell } from '@/components/NotificationBell';
import { Pressable } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { ReviewHint } from '@/components/ReviewHint';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { TodayQuests } from '@/components/TodayQuests';
import { WeekRing } from '@/components/WeekRing';
import { WeekSheet } from '@/components/WeekSheet';
import { useChoices, useSetChoices } from '@/hooks/choices';
import { useFriends, useLanguage, useMyProfile, useProgress } from '@/hooks/queries';
import { useLock } from '@/hooks/useLock';
import { useReminderSync } from '@/hooks/useReminderSync';
import { errorMessage } from '@/lib/errors';
import { freeTime } from '@/lib/freeTime';
import { untilWords } from '@/lib/lock/words';
import { feedback } from '@/lib/haptics';
import { useHome } from '@/lib/home';
import { guideRef, setGuideScroll } from '@/store/guide';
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
  useReminderSync(day.data);

  const header = (
    <View style={styles.header}>
      {inboxEnabled ? <NotificationBell unread={unread} /> : null}
      <Pressable ref={guideRef('profile')} accessibilityRole="button" accessibilityLabel={t('tabs.profile')} hitSlop={6} onPress={() => router.push('/profile')}
        style={({ pressed }) => pressed && { opacity: 0.6 }}>
        <Avatar name={profile?.display_name ?? '?'} path={profile?.avatar_path} size={36} />
      </Pressable>
    </View>
  );
  return (
    <Screen title={t('today.title')} headerRight={header} scroll={false} bleed>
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
  const [week, setWeek] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pairing, setPairing] = useState<string | null>(null); // the quest someone is asked to
  const pairEnabled = useFlag('quest_together');
  const friends = (useFriends().data ?? []).filter((f) => f.status === 'friends');
  const shareEnabled = useFlag('share_cards');
  const announcements = useAnnouncements();
  const updateAvailable = useRemoteStore((s) => s.bootstrap?.update_available ?? false);
  const storeUrl = useRemoteStore((s) => s.bootstrap?.store_url ?? null);

  const full = data.done >= data.max;
  // Both done: only what was done stays. Otherwise the ones that are still open come first.
  const shown = threeOf(data.cards);
  const cards = full ? data.cards.filter((c) => c.done) : [...shown.filter((c) => !c.done), ...shown.filter((c) => c.done)];
  const { minutes, later } = freeTime(data.time);
  const earns = data.rules.minutes;

  // The guide may point at a card that is further down on a small phone.
  const stage = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrolled = useRef(0);
  useEffect(() => {
    setGuideScroll((box) => {
      (stage.current as unknown as ViewInstance | null)?.measureInWindow((_x, top, _w, height) => {
        const by = box.y + box.height > top + height ? box.y + box.height - top - height + 8 : box.y < top ? box.y - top - 8 : 0;
        if (by) stage.current?.scrollTo({ y: scrolled.current + by, animated: false });
      });
    });
    return () => setGuideScroll(null);
  }, []);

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

  const note = data.sick ? null : data.bad_weather ? t('choice.badWeather') : data.dark ? t('choice.dark') : null;
  const locked = lock.on && lock.status !== 'lost';
  // With the lock on, the phone knows what is really left.
  const timeLine = lock.status === 'paused' ? t('lock.paused')
    : lock.status === 'shut' && lock.until ? t(lock.complete ? 'lock.complete.on' : 'lock.hours.now', { time: untilWords(lock.until) })
    : lock.status === 'open' ? t('time.left', { count: lock.left })
    : !locked && minutes ? t('time.now', { count: minutes })
    : later ? t('time.later', { count: later.minutes })
    : full ? (locked && earns ? t('lock.usedUp') : null)
    : earns ? t('time.earn', { count: earns }) : null;
  // One thing at a time, the most important first.
  const missing = lock.status === 'lost' ? { text: t('lock.lost'), to: '/rules' as const }
    : !home ? { text: t('home.missing'), to: '/setup' as const }
    : lockSupported && !lock.on && data.rules.lock_wanted ? { text: t('lock.missing'), to: '/rules' as const } : null;

  return (
    <>
      <Pressable ref={guideRef('week')} accessibilityRole="button" accessibilityHint={t('ring.title')} onPress={() => setWeek(true)}
        style={({ pressed }) => [styles.week, pressed && { opacity: 0.6 }]}>
        <WeekRing goal={data.week.goal} done={data.week.done} size={40} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{t('ring.progress', { done: data.week.done, count: data.week.goal })}</AppText>
          {timeLine ? <AppText variant="secondary">{timeLine}</AppText> : null}
        </View>
        <ChevronRight size={18} color={colors.muted} />
      </Pressable>

      {/* Fits on the page. Only a long quest on a small phone can be scrolled. */}
      <ScrollView ref={stage} onScroll={(e) => { scrolled.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={32}
        style={styles.scroll} contentContainerStyle={styles.stage} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
        <OutboxNote />
        {announcements.map((a) => <AnnouncementBanner key={a.id} announcement={a} />)}
        {missing ? (
          <Pressable ref={home ? undefined : guideRef('setup')} accessibilityRole="button" onPress={() => router.push(missing.to)} style={({ pressed }) => [styles.hint, pressed && { opacity: 0.6 }]}>
            <AppText variant="secondary" style={styles.flex}>{missing.text}</AppText>
            <ChevronRight size={16} color={colors.muted} />
          </Pressable>
        ) : null}
        <ReviewHint />
        {data.offline ? null : <QuestInvites invites={data.invites ?? []} onAnswered={setChoices} />}
        {cards.length ? (
          <TodayQuests
            cards={cards}
            note={note}
            city={t(`cities.${data.city_id}`)}
            day={data.date}
            full={full}
            declining={busy}
            rolls={data.offline ? null : data.rolls_left ?? null}
            unlimited={data.test_mode}
            onRolled={setChoices}
            onOwn={data.test_mode || data.rolls_left === 0 ? () => router.push('/quest/new') : undefined}
            onStart={(id) => router.push({ pathname: '/quest/[id]', params: { id } })}
            onShare={shareEnabled ? (quest) => router.push({ pathname: '/share', params: { quest } }) : undefined}
            onDecline={() => run(() => declineFriendsQuest(lang))}
            onPair={pairEnabled && friends.length && !data.offline ? setPairing : undefined}
          />
        ) : (
          <View style={styles.empty}><AppText variant="body">{t(full ? 'today.allDone' : 'errors.NO_QUESTS_AVAILABLE')}</AppText></View>
        )}
        {full ? <Button title={t('today.openFeed')} onPress={() => router.navigate('/friends')} /> : null}
        {updateAvailable && storeUrl ? <Button title={t('gate.updateButton')} variant="secondary" onPress={() => Linking.openURL(storeUrl)} /> : null}
        {data.test_mode && data.done > 0 ? <Button variant="ghost" title={t('today.testReset')} loading={busy} onPress={onReset} /> : null}
      </ScrollView>

      <FriendPickSheet visible={!!pairing} title={t('pair.title')} hint={t('pair.hint')} one onClose={() => setPairing(null)}
        onSend={async ([friend]) => {
          const name = friends.find((f) => f.user_id === friend)?.display_name ?? '';
          await inviteToQuest(pairing!, friend);
          Alert.alert(t('pair.sent', { name }));
        }} />

      <WeekSheet
        visible={week}
        data={data}
        busy={busy}
        onClose={() => setWeek(false)}
        onFreeDay={() => confirm(t('ring.freeAsk'), t('ring.freeAskText', { count: earns }), t('ring.freeYes'), () => run(() => takeFreeDay(lang)))}
        onSick={() => confirm(t('ring.sickAsk'), t('ring.sickAskText'), t('ring.sickYes'), () => run(() => setSickDay(lang), () => setWeek(false)))}
        onRules={() => { setWeek(false); router.push('/rules'); }}
        onReview={() => { setWeek(false); router.push({ pathname: '/share', params: { tab: 'week' } }); }}
      />
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  week: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  scroll: { flex: 1 },
  stage: { flexGrow: 1, gap: spacing.sm },
  hint: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: layout.minTouchSize,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.control, backgroundColor: colors.tint,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
}));
