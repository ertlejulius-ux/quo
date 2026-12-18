import { useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { claimChallengeReward, rerollQuest } from '@/api/growth';
import { AnnouncementBanner } from '@/components/AnnouncementBanner';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ChallengeCard } from '@/components/ChallengeCard';
import { NotificationBell } from '@/components/NotificationBell';
import { Outings } from '@/components/Outings';
import { QuestCard } from '@/components/QuestCard';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { StreakPill } from '@/components/StreakPill';
import { WeekLine } from '@/components/WeekLine';
import { useChallenges, useLanguage, useProgress, useToday } from '@/hooks/queries';
import { useReminderSync } from '@/hooks/useReminderSync';
import { errorMessage } from '@/lib/errors';
import { queryKeys } from '@/lib/queryClient';
import { useAnnouncements, useFlag, useRemoteStore } from '@/store/remote';
import { spacing, useColors } from '@/theme';
import { FrozenDayIcon } from '@/components/marks';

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
    void queryClient.invalidateQueries({ queryKey: ['outings'] });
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
      <Screen brand title={t('today.title')} headerRight={header}>
        <LoadingView />
      </Screen>
    );
  }
  if (today.isError) {
    return (
      <Screen brand title={t('today.title')} headerRight={header}>
        <ErrorView error={today.error} onRetry={onRefresh} />
      </Screen>
    );
  }

  const d = today.data;
  const dailyDone = d.completed_slot !== null;
  const open = (questId: string) => router.push({ pathname: '/quest/[id]', params: { id: questId } });

  const canReroll = rerollEnabled && !dailyDone && (d.rerolls_left ?? 0) > 0;

  function onReroll() {
    Alert.alert(t('today.rerollTitle'), t('today.rerollText', { count: d.rerolls_left ?? 0 }), [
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
    <Screen brand title={t('today.title')} headerRight={header} refreshing={refreshing} onRefresh={onRefresh}>
      {updateAvailable && storeUrl ? (
        <Card>
          <AppText variant="bodyStrong">{t('gate.softUpdateTitle')}</AppText>
          <Button title={t('gate.updateButton')} variant="secondary" onPress={() => Linking.openURL(storeUrl)} />
        </Card>
      ) : null}

      {announcements.map((a, i) => (
        <AnnouncementBanner key={a.id} announcement={a} index={i} />
      ))}

      {p ? (
        <View style={styles.weekBlock}>
          <WeekLine week={p.week} today={d.date} />
          {p.max_freezes ? (
            <View style={styles.freezeRow}>
              <FrozenDayIcon size={18} color={colors.muted} />
              <AppText variant="secondary" style={styles.flex}>
                {t('today.freezes', { count: p.streak_freezes ?? 0, max: p.max_freezes })}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}

      <QuestCard
        index={0}
        quest={d.main}
        variant="main"
        done={d.completed_slot === 'main'}
        disabled={dailyDone}
        onStart={() => open(d.main.id)}
      />

      {dailyDone ? (
        <AppText variant="bodyStrong" accessibilityLiveRegion="polite">
          {t('today.allDone')}
        </AppText>
      ) : p?.streak_at_risk ? (
        <AppText variant="secondary">{t('today.streakAtRisk', { count: p.current_streak })}</AppText>
      ) : null}

      {!dailyDone && rerollEnabled ? (
        canReroll ? (
          <View style={styles.rerollRow}>
            <Button title={t('today.reroll')} variant="ghost" onPress={onReroll} loading={rerolling} style={styles.rerollButton} />
            <AppText variant="secondary">{t('today.rerollsLeft', { count: d.rerolls_left ?? 0 })}</AppText>
          </View>
        ) : (
          <AppText variant="secondary">{t('today.rerollNone')}</AppText>
        )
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

      <Outings day={d.date} dailyDone={dailyDone} />

      {d.boss ? (
        <QuestCard index={2} quest={d.boss} variant="boss" done={d.boss_completed} onStart={() => open(d.boss!.id)} />
      ) : null}

      {openChallenges.length > 0 ? (
        <View style={styles.section}>
          <AppText variant="label" accessibilityRole="header">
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  weekBlock: {
    gap: spacing.md,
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
  rerollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  rerollButton: {
    alignSelf: 'flex-start',
  },
});
