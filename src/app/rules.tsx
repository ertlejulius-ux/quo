import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Openness } from '@/api/choices';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { GoalPicker } from '@/components/GoalPicker';
import { InterestPills } from '@/components/InterestPills';
import { LockSheet } from '@/components/LockSheet';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SettingsRow } from '@/components/SettingsRow';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { SubScreen } from '@/components/SubScreen';
import { TimeWheel } from '@/components/TimeWheel';
import { useRules, useSaveRules } from '@/hooks/choices';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { HOME_RADIUS_M, useHome } from '@/lib/home';
import { requestLocationPermission } from '@/lib/location';
import { makeStyles, spacing } from '@/theme';

const levels = ['1', '2', '3'] as const;

// Everything someone can set for themselves, on one page.
export default function RulesScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const rules = useRules();
  const save = useSaveRules().mutate;
  const { home, saveHere, forget } = useHome();
  const [locating, setLocating] = useState(false);
  const [unlocking, setUnlocking] = useState(false);

  if (!rules.data) {
    return (
      <SubScreen title={t('rules.title')}>
        {rules.isError ? <ErrorView error={rules.error} onRetry={() => rules.refetch()} /> : <LoadingView />}
      </SubScreen>
    );
  }
  const r = rules.data;

  async function onHome() {
    setLocating(true);
    try {
      await saveHere();
      feedback('success');
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setLocating(false);
    }
  }

  async function onNearby(on: boolean) {
    if (on && !(await requestLocationPermission())) {
      Alert.alert(t('errors.LOCATION_DENIED'), undefined, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('proof.openSettings'), onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    save({ nearby: on });
  }

  return (
    <SubScreen title={t('rules.title')}>
      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">{t('rules.timeTitle')}</AppText>
        <TimeWheel value={r.minutes} onChange={(minutes) => save({ minutes })} />
        <AppText variant="secondary">{t(r.minutes ? 'rules.timeText' : 'rules.timeZero')}</AppText>
      </View>

      <View style={styles.section}>
        <SettingsRow
          label={t('lock.title')}
          description={t('lock.soon')}
          value={r.lock_wanted === true}
          onValueChange={(on) => (on ? save({ lock_wanted: true }) : setUnlocking(true))}
        />
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">{t('rules.goalTitle')}</AppText>
        <GoalPicker value={r.weekly_goal} onChange={(weekly_goal) => save({ weekly_goal })} />
        <AppText variant="secondary">
          {r.weekly_goal === 7 ? t('rules.goalNone') : t('rules.goalText', { count: 7 - r.weekly_goal })}
        </AppText>
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">{t('rules.opennessTitle')}</AppText>
        <SegmentedControl options={levels.map((l) => ({ value: l, label: t(`rules.openness.${l}`) }))}
          value={String(r.openness) as (typeof levels)[number]}
          onChange={(l) => { feedback('tick'); save({ openness: Number(l) as Openness }); }} />
        <AppText variant="secondary">{t(`rules.opennessText.${r.openness}`)}</AppText>
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">{t('rules.interestsTitle')}</AppText>
        <InterestPills value={r.interests} onChange={(interests) => save({ interests })} />
        <AppText variant="secondary">{t('rules.interestsText')}</AppText>
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">{t('home.title')}</AppText>
        <AppText variant="secondary">{t(home ? 'home.saved' : 'home.text', { meters: HOME_RADIUS_M })}</AppText>
        <Button title={t(home ? 'home.move' : 'home.save')} variant="secondary" loading={locating} onPress={onHome} />
        {home ? <Button title={t('home.forget')} variant="ghost" onPress={forget} /> : null}
      </View>

      <View style={styles.section}>
        <SettingsRow label={t('rules.nearby')} description={t('rules.nearbyText')} value={r.nearby} onValueChange={onNearby} />
      </View>

      <LockSheet visible={unlocking} onClose={() => setUnlocking(false)}
        onUnlock={() => { save({ lock_wanted: false }); setUnlocking(false); }} />
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  section: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: spacing.md, paddingBottom: spacing.xl, borderBottomWidth: 1, borderBottomColor: colors.line },
}));
