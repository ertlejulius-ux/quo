import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { ProgressBar } from '@/components/ProgressBar';
import { QuestCard } from '@/components/QuestCard';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { StreakPill } from '@/components/StreakPill';
import { WeekStreak } from '@/components/WeekStreak';
import { useProgress, useToday } from '@/hooks/queries';
import { useReminderSync } from '@/hooks/useReminderSync';
import { formatNumber } from '@/i18n/format';
import { spacing } from '@/theme';

export default function TodayScreen() {
  const { t } = useTranslation();
  const today = useToday();
  const progress = useProgress();
  useReminderSync(progress.data);

  const refreshing = today.isRefetching || progress.isRefetching;
  const onRefresh = () => {
    today.refetch();
    progress.refetch();
  };

  const p = progress.data;
  const streakPill = p ? <StreakPill streak={p.current_streak} atRisk={p.streak_at_risk} /> : null;

  if (today.isPending) {
    return (
      <Screen title={t('today.title')} headerRight={streakPill}>
        <LoadingView />
      </Screen>
    );
  }
  if (today.isError) {
    return (
      <Screen title={t('today.title')} headerRight={streakPill}>
        <ErrorView error={today.error} onRetry={onRefresh} />
      </Screen>
    );
  }

  const d = today.data;
  const dailyDone = d.completed_slot !== null;
  const open = (questId: string) => router.push({ pathname: '/quest/[id]', params: { id: questId } });

  const levelRange = p ? p.level_xp_next - p.level_xp_start : 1;
  const levelValue = p ? (p.xp_total - p.level_xp_start) / levelRange : 0;

  return (
    <Screen
      title={t('today.title')}
      headerRight={streakPill}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      {dailyDone ? (
        <AppText variant="bodyStrong">{t('today.allDone')}</AppText>
      ) : p?.streak_at_risk ? (
        <AppText variant="bodyStrong">{t('today.streakAtRisk', { count: p.current_streak })}</AppText>
      ) : null}

      <QuestCard
        index={0}
        quest={d.main}
        variant="main"
        done={d.completed_slot === 'main'}
        disabled={dailyDone}
        onStart={() => open(d.main.id)}
      />

      {d.completed_slot !== 'main' ? (
        <QuestCard
          index={1}
          quest={d.easy}
          variant="easy"
          done={d.completed_slot === 'easy'}
          disabled={dailyDone}
          onStart={() => open(d.easy.id)}
        />
      ) : null}

      {d.boss ? (
        <View style={styles.section}>
          <AppText variant="heading" accessibilityRole="header">
            {t('today.bossTitle')}
          </AppText>
          <QuestCard
            index={2}
            quest={d.boss}
            variant="boss"
            done={d.boss_completed}
            onStart={() => open(d.boss!.id)}
          />
        </View>
      ) : null}

      {p ? (
        <Card index={3}>
          <AppText variant="heading" accessibilityRole="header">
            {t('today.thisWeek')}
          </AppText>
          <WeekStreak week={p.week} today={d.date} />
          <View style={styles.levelRow}>
            <AppText variant="bodyStrong">{t('progress.level', { level: p.level })}</AppText>
            <AppText variant="secondary">
              {t('progress.xpToNext', {
                xp: formatNumber(p.level_xp_next - p.xp_total),
                level: p.level + 1,
              })}
            </AppText>
          </View>
          <ProgressBar
            value={levelValue}
            accessibilityLabel={t('progress.levelA11y', { level: p.level })}
          />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  levelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
