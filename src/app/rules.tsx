import { router, usePreventRemove } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Alert, Linking, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Openness, Rules } from '@/api/choices';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { GoalPicker } from '@/components/GoalPicker';
import { InterestPills } from '@/components/InterestPills';
import { LockSection } from '@/components/LockSection';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SettingsRow } from '@/components/SettingsRow';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { SubScreen } from '@/components/SubScreen';
import { nightTimes, TimesPicker } from '@/components/TimesPicker';
import { TimeWheel } from '@/components/TimeWheel';
import { useRules, useSaveRules } from '@/hooks/choices';
import { useLock } from '@/hooks/useLock';
import { feedback } from '@/lib/haptics';
import { useHome } from '@/lib/home';
import { softer, type Times } from '@/lib/lock/block';
import { requestLocationPermission } from '@/lib/location';
import { setTimes } from '@/store/lock';
import { useUserId } from '@/store/session';
import { homeDistances, type HomeMeters, useSettingsStore } from '@/store/settings';
import { makeStyles, spacing, useColors } from '@/theme';

const levels = ['1', '2', '3'] as const;

// What can be changed here and counts after "save". The lock itself has its own steps.
type Draft = Partial<Pick<Rules, 'minutes' | 'weekly_goal' | 'openness' | 'interests' | 'nearby'>> & { meters?: HomeMeters; times?: Times | null };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// Everything someone can set for themselves, on one page.
export default function RulesScreen() {
  const { t } = useTranslation();
  const rules = useRules();
  if (!rules.data) {
    return (
      <SubScreen title={t('rules.title')}>
        {rules.isError ? <ErrorView error={rules.error} onRetry={() => rules.refetch()} /> : <LoadingView />}
      </SubScreen>
    );
  }
  return <Form r={rules.data} />;
}

function Form({ r }: { r: Rules }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const save = useSaveRules();
  const lock = useLock();
  const userId = useUserId();
  const setAsked = useSettingsStore((s) => s.setAsked);
  const { home, meters, save: saveHome } = useHome();
  const setMeters = useSettingsStore((s) => s.setHomeMeters);
  const [draft, setDraft] = useState<Draft>({});
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const now = {
    minutes: r.minutes_next ?? r.minutes, weekly_goal: r.weekly_goal, openness: r.openness, interests: r.interests, nearby: r.nearby,
    meters, times: lock.times,
  };
  const v = { ...now, ...draft };
  const changed = (Object.keys(draft) as (keyof Draft)[]).filter((key) => !same(
    key === 'interests' ? [...v.interests].sort() : v[key], key === 'interests' ? [...now.interests].sort() : now[key]));
  const dirty = changed.length > 0;
  const set = (next: Draft) => { setSaved(null); setDraft((d) => ({ ...d, ...next })); };

  // The hours are on this page: no need to ask about them again when the app opens.
  const lockOn = lock.on && lock.status !== 'lost';
  useEffect(() => { if (lockOn && userId) setAsked(userId, { hours: true }); }, [lockOn, userId, setAsked]);

  async function onSave(): Promise<boolean> {
    setBusy(true);
    try {
      const { meters: nextMeters, times, ...own } = draft;
      const changes = Object.fromEntries(Object.entries(own).filter(([key]) => changed.includes(key as keyof Draft))) as Partial<Rules>;
      const after = Object.keys(changes).length ? await save.mutateAsync(changes) : r;
      if (changed.includes('times') && times !== undefined) await setTimes(times);
      if (nextMeters && changed.includes('meters')) setMeters(nextMeters);
      // Stricter hours count now, looser ones from tomorrow. One change can be both.
      const later = changed.includes('times') && softer(lock.times, times ?? null);
      const sooner = changed.includes('times') && softer(times ?? null, lock.times);
      const words = [
        t('rules.saved'),
        changes.minutes === undefined ? null
          : after.minutes_next != null ? t('rules.savedMore', { count: after.minutes_next })
          : after.minutes === 0 ? t('rules.savedZero') : t('rules.savedMinutes', { count: after.minutes }),
        later ? t(sooner ? 'rules.savedHoursBoth' : 'rules.savedHours') : null,
        changes.openness || changes.interests ? t('rules.savedQuests') : null,
      ].filter(Boolean).join(' ');
      // What was changed while this was saving stays to be saved.
      setDraft((d) => Object.fromEntries(Object.entries(d).filter(([key, value]) => !same(value, draft[key as keyof Draft]))));
      setSaved(words);
      feedback('tap');
      AccessibilityInfo.announceForAccessibility(words);
      return true;
    } catch {
      return false; // the reason was shown already, everything stays as chosen
    } finally {
      setBusy(false);
    }
  }

  usePreventRemove(dirty, ({ repeat }) => {
    Alert.alert(t('rules.leaveTitle'), undefined, [
      { text: t('common.save'), onPress: () => { void onSave().then((ok) => { if (ok) repeat(); }); } },
      { text: t('rules.leaveDrop'), style: 'destructive', onPress: () => { setDraft({}); repeat(); } },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  });

  async function onNearby(on: boolean) {
    if (on && !(await requestLocationPermission())) {
      Alert.alert(t('errors.LOCATION_DENIED'), undefined, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('proof.openSettings'), onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    set({ nearby: on });
  }

  const footer = dirty ? <Button title={t('common.save')} onPress={() => void onSave()} loading={busy} />
    : saved ? (
      <View style={styles.saved}>
        <Check size={20} color={colors.accent} strokeWidth={2.5} />
        <AppText variant="bodyStrong" style={styles.flex}>{saved}</AppText>
      </View>
    ) : null;

  return (
    <SubScreen title={t('rules.title')} footer={footer}>
      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">{t('rules.timeTitle')}</AppText>
        <TimeWheel value={v.minutes} onChange={(minutes) => set({ minutes })} />
        <AppText variant="secondary">
          {r.minutes_next != null && draft.minutes === undefined ? t('rules.timeTomorrow', { count: r.minutes }) : t(v.minutes ? 'rules.timeText' : 'rules.timeZero')}
        </AppText>
      </View>

      <View style={styles.section}>
        <LockSection onWanted={(lock_wanted) => save.mutate({ lock_wanted })} />
        {lockOn ? (
          <>
            <SettingsRow label={t('lock.hours.title')} description={t('lock.hours.text')} value={!!v.times}
              onValueChange={(on) => set({ times: on ? (now.times ?? nightTimes) : null })} />
            {v.times ? <TimesPicker value={v.times} onChange={(times) => set({ times })} /> : null}
          </>
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">{t('rules.goalTitle')}</AppText>
        <GoalPicker value={v.weekly_goal} onChange={(weekly_goal) => set({ weekly_goal })} />
        <AppText variant="secondary">
          {v.weekly_goal === 7 ? t('rules.goalNone') : t('rules.goalText', { count: 7 - v.weekly_goal })}
        </AppText>
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">{t('rules.opennessTitle')}</AppText>
        <SegmentedControl options={levels.map((l) => ({ value: l, label: t(`rules.openness.${l}`) }))}
          value={String(v.openness) as (typeof levels)[number]}
          onChange={(l) => { feedback('tick'); set({ openness: Number(l) as Openness }); }} />
        <AppText variant="secondary">{t(`rules.opennessText.${v.openness}`)}</AppText>
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">{t('rules.interestsTitle')}</AppText>
        <InterestPills value={v.interests} onChange={(interests) => set({ interests })} />
        <AppText variant="secondary">{t('rules.interestsText')}</AppText>
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">{t('home.title')}</AppText>
        <AppText variant="secondary">{t(home ? 'home.saved' : 'home.missing')}</AppText>
        <Button title={t(home ? 'home.move' : 'home.set')} variant="secondary" onPress={() => router.push('/home')} />
        {home ? <Button title={t('home.forget')} variant="ghost" onPress={() => saveHome(null)} /> : null}
        <AppText variant="bodyStrong">{t('home.metersTitle')}</AppText>
        <SegmentedControl options={homeDistances.map((m) => ({ value: String(m), label: t('home.metersOption', { meters: m }) }))}
          value={String(v.meters)} onChange={(m) => { feedback('tick'); set({ meters: Number(m) as HomeMeters }); }} />
      </View>

      <View style={styles.section}>
        <SettingsRow label={t('rules.nearby')} description={t('rules.nearbyText')} value={v.nearby} onValueChange={onNearby} />
      </View>
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  section: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: spacing.md, paddingBottom: spacing.xl, borderBottomWidth: 1, borderBottomColor: colors.line },
  saved: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 50 },
  flex: { flex: 1 },
}));
