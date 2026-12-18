import { useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { Shuffle, Snowflake } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { claimChallengeReward, rerollQuest } from '@/api/growth';
import { AnnouncementBanner } from '@/components/AnnouncementBanner';
import { AppText } from '@/components/AppText';
import { BoostBanner } from '@/components/BoostBanner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ChallengeCard } from '@/components/ChallengeCard';
import { NotificationBell } from '@/components/NotificationBell';
import { ProgressBar } from '@/components/ProgressBar';
import { QuestCard } from '@/components/QuestCard';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { StreakPill } from '@/components/StreakPill';
import { WeekStreak } from '@/components/WeekStreak';
import { useChallenges, useLanguage, useProgress, useToday } from '@/hooks/queries';
import { useReminderSync } from '@/hooks/useReminderSync';
import { formatNumber } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { queryKeys } from '@/lib/queryClient';
import { useAnnouncements, useFlag, useRemoteStore } from '@/store/remote';
import { spacing, useColors } from '@/theme';

export default function TodayScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const lang = useLanguage();
  const queryClient = useQueryClient();
  const today = useToday();
  const progress = useProgress();
  const challenges = useChallenges();
  const announcements = useAnnouncements();
  const updateAvailable = useRemoteStore((s) => s.bootstrap?.update_available ?? false);
  const storeUrl = useRemoteStore((s) => s.bootstrap?.store_url ?? null);
  const rerollEnabled = useFlag('quest_reroll');
  const inboxEnabled = useFlag('notifications_inbox');
  const [rerolling, setRerolling] = useState(false);
  const [claiming, setClaiming] = useState<string | null>(null);
  useReminderSync(progress.data);

  const refreshing = today.isRefetching || progress.isRefetching;
  const onRefresh = () => {
    today.refetch();
    progress.refetch();
    challenges.refetch();
  };

  const p = progress.data;
  const header = (
    <View style={styles.headerRight}>
      {p ? <StreakPill streak={p.current_streak} atRisk={p.streak_at_risk} /> : null}
      {inboxEnabled ? <NotificationBell unread={p?.unread_notifications ?? 0} /> : null}
    </View>
  );

  if (today.isPending) {
    return (
      <Screen title={t('today.title')} headerRight={header}>
        <LoadingView />
      </Screen>
    );
  }
  if (today.isError) {
    return (
      <Screen title={t('today.title')} headerRight={header}>
        <ErrorView error={today.error} onRetry={onRefresh} />
      </Screen>
    );
  }

  const d = today.data;
  const dailyDone = d.completed_slot !== null;
  const open = (questId: string) => router.push({ pathname: '/quest/[id]', params: { id: questId } });

  const levelRange = p ? p.level_xp_next - p.level_xp_start : 1;
  const levelValue = p ? (p.xp_total - p.level_xp_start) / levelRange : 0;
  const canReroll = rerollEnabled && !dailyDone && (d.rerolls_left ?? 0) > 0;

  function onReroll() {
    Alert.alert(t('today.rerollTitle'), t('today.rerollText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('today.rerollConfirm'),
        onPress: async () => {
          setRerolling(true);
          try {
            const next = await rerollQuest(lang);
            queryClient.setQueryData(queryKeys.today(lang), next);
          } catch (e) {
            Alert.alert(errorMessage(e));
          } finally {
            setRerolling(false);
          }
        },
      },
    ]);
  }

  async function onClaim(challengeId: string) {
    setClaiming(challengeId);
    try {
      const xp = await claimChallengeReward(challengeId);
      Alert.alert(t('challenges.claimedTitle'), t('challenges.claimedText', { xp }));
      challenges.refetch();
      progress.refetch();
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setClaiming(null);
    }
  }

  const openChallenges = (challenges.data ?? []).filter((c) => !c.ended || (c.progress >= c.target && !c.claimed));

  return (
    <Screen title={t('today.title')} headerRight={header} refreshing={refreshing} onRefresh={onRefresh}>
      {updateAvailable && storeUrl ? (
        <Card>
          <AppText variant="bodyStrong">{t('gate.softUpdateTitle')}</AppText>
          <Button title={t('gate.updateButton')} variant="secondary" onPress={() => Linking.openURL(storeUrl)} />
        </Card>
      ) : null}

      {announcements.map((a, i) => (
        <AnnouncementBanner key={a.id} announcement={a} index={i} />
      ))}

      {d.boost ? <BoostBanner boost={d.boost} /> : null}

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

      {canReroll ? (
        <Button
          title={t('today.reroll')}
          variant="ghost"
          icon={<Shuffle size={18} color={colors.text} />}
          onPress={onReroll}
          loading={rerolling}
        />
      ) : null}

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
          <QuestCard index={2} quest={d.boss} variant="boss" done={d.boss_completed} onStart={() => open(d.boss!.id)} />
        </View>
      ) : null}

      {openChallenges.length > 0 ? (
        <View style={styles.section}>
          <AppText variant="heading" accessibilityRole="header">
            {t('challenges.title')}
          </AppText>
          {openChallenges.map((c, i) => (
            <ChallengeCard
              key={c.id}
              challenge={c}
              index={3 + i}
              busy={claiming === c.id}
              onClaim={() => onClaim(c.id)}
            />
          ))}
        </View>
      ) : null}

      {p ? (
        <Card index={4}>
          <AppText variant="heading" accessibilityRole="header">
            {t('today.thisWeek')}
          </AppText>
          <WeekStreak week={p.week} today={d.date} />
          {p.max_freezes ? (
            <View style={styles.freezeRow}>
              <Snowflake size={16} color={colors.accent} />
              <AppText variant="secondary" style={styles.flex}>
                {t('today.freezes', { count: p.streak_freezes ?? 0, max: p.max_freezes })}
              </AppText>
            </View>
          ) : null}
          {p.next_milestone ? (
            <AppText variant="secondary">
              {t('today.nextMilestone', { count: p.next_milestone - p.current_streak, days: p.next_milestone })}
            </AppText>
          ) : null}
          <View style={styles.levelRow}>
            <AppText variant="bodyStrong">{t('progress.level', { level: p.level })}</AppText>
            <AppText variant="secondary">
              {t('progress.xpToNext', {
                xp: formatNumber(p.level_xp_next - p.xp_total),
                level: p.level + 1,
              })}
            </AppText>
          </View>
          <ProgressBar value={levelValue} accessibilityLabel={t('progress.levelA11y', { level: p.level })} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  section: {
    gap: spacing.md,
  },
  flex: { flex: 1 },
  freezeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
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
