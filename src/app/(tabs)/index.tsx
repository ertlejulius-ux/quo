import { usePersonal } from '@/store/style';
import { feedback } from '@/lib/haptics';
import { SuggestQuest } from '@/components/SuggestQuest';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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

import { DailyPuzzle } from '@/components/DailyPuzzle';
import { ProofPhoto } from '@/components/ProofPhoto';
import { WeekLine } from '@/components/WeekLine';
import { supabase } from '@/lib/supabase';
import { useUserId } from '@/store/session';
import { QuestCard } from '@/components/QuestCard';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { FriendsToday } from '@/components/FriendsToday';
import { StreakPill } from '@/components/StreakPill';
import { useChallenges, useLanguage, useProgress, useToday } from '@/hooks/queries';
import { useReminderSync } from '@/hooks/useReminderSync';
import { errorMessage } from '@/lib/errors';
import { queryKeys } from '@/lib/queryClient';
import { useAnnouncements, useFlag, useRemoteStore } from '@/store/remote';
import { spacing } from '@/theme';

export default function TodayScreen() {
  const { t } = useTranslation();
  const showWeek = usePersonal('week');
  const lang = useLanguage();
  const queryClient = useQueryClient();
  const today = useToday();
  const progress = useProgress();
  const user = useUserId();
  const day = today.data?.date;
  const slot = today.data?.completed_slot;
  const photo = useQuery({
    queryKey: ['daily-photo', user, day, slot],
    enabled: !!user && !!day && !!slot,
    queryFn: async () => {
      const { data, error } = await supabase.from('quest_completions')
        .select('photo_back_path,photo_front_path').eq('user_id', user!)
        .eq('quest_date', day!).eq('slot', slot!).eq('participant', false)
        .eq('moderation_status', 'visible').maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const challenges = useChallenges();
  const announcements = useAnnouncements();
  const updateAvailable = useRemoteStore((s) => s.bootstrap?.update_available ?? false);
  const storeUrl = useRemoteStore((s) => s.bootstrap?.store_url ?? null);
  const rerollEnabled = useFlag('quest_reroll');
  const inboxEnabled = useFlag('notifications_inbox');
  const ideasEnabled = useFlag('quest_ideas');
  const puzzleEnabled = useFlag('daily_puzzle');
  const [switching, setSwitching] = useState(false);
  const [rerolling, setRerolling] = useState(false);
  const [claiming, setClaiming] = useState<string | null>(null);
  useReminderSync(progress.data);

  const onRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['outings'] });
    return Promise.all([today.refetch(), progress.refetch(), challenges.refetch()]);
  };

  const p = progress.data;
  const header = (
    <View style={styles.headerRight}>
      {p ? <StreakPill streak={p.current_streak} atRisk={p.streak_at_risk} /> : null}
      {inboxEnabled ? <NotificationBell unread={p?.unread_notifications ?? 0} /> : null}
    </View>
  );

  if (today.isPending || progress.isPending) {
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
            setSwitching(false);
            feedback('reaction');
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
      feedback('success');
      Alert.alert(t('challenges.claimedTitle'), t('challenges.claimedText', { xp }));
      challenges.refetch();
      progress.refetch();
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setClaiming(null);
    }
  }

  const mainQuest = (
      <QuestCard
        index={0}
        quest={d.completed_slot === 'easy' ? d.easy : d.main}
        day={d.date}
        week={p?.week}
        variant="main"
        done={dailyDone}
        disabled={dailyDone}
        onStart={() => open(d.main.id)}
      />
  );
  const openChallenges = (challenges.data ?? []).filter((c) => !c.ended || (c.progress >= c.target && !c.claimed));

  const easyBlock = (
    <>
      <QuestCard quest={d.easy} variant="easy" onStart={() => open(d.easy.id)} />
      {rerollEnabled && (canReroll ? (
        <View style={styles.rerollRow}>
          <Button title={t('today.reroll')} variant="ghost" onPress={onReroll} loading={rerolling} style={styles.rerollButton} />
          <AppText variant="secondary">{t('today.rerollsLeft', { count: d.rerolls_left ?? 0 })}</AppText>
        </View>
      ) : (
        <AppText variant="secondary">{t('today.rerollNone')}</AppText>
      ))}
    </>
  );

  const hasMore = ideasEnabled || !!d.boss || openChallenges.length > 0 || announcements.length > 0;

  const more = (
    <>
      {ideasEnabled && <SuggestQuest />}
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
      {announcements.map((a, i) => (
        <AnnouncementBanner key={a.id} announcement={a} index={i} />
      ))}

    </>
  );

  return (
    <Screen key={d.date + d.main.id} brand title={t('today.title')} headerRight={header} onRefresh={onRefresh}>
      {updateAvailable && storeUrl ? (
        <Card>
          <AppText variant="bodyStrong">{t('gate.softUpdateTitle')}</AppText>
          <Button title={t('gate.updateButton')} variant="secondary" onPress={() => Linking.openURL(storeUrl)} />
        </Card>
      ) : null}

      {dailyDone ? (
        <>
          {photo.data ? (
            <>
              {showWeek && p?.week && <WeekLine compact week={p.week} today={d.date} />}
              <View style={{ width: '100%', maxWidth: 315, alignSelf: 'center', gap: spacing.sm }}>
                <ProofPhoto backPath={photo.data.photo_back_path} frontPath={photo.data.photo_front_path}
                  questTitle={slot === 'easy' ? d.easy.title : d.main.title} />
                <AppText variant="bodyStrong" style={{textAlign: 'center'}}>
                  ✓ {slot === 'easy' ? d.easy.title : d.main.title}
                </AppText>
              </View>
            </>
          ) : mainQuest}
          <Button title={t('today.openFeed')} onPress={() => router.navigate('/friends')} />
        </>
      ) : switching ? (
        puzzleEnabled ? <DailyPuzzle day={d.date} onBack={() => setSwitching(false)}>{easyBlock}</DailyPuzzle> : (
          <>
            {easyBlock}
            <Button title={t('today.backToQuest')} onPress={() => setSwitching(false)} />
          </>
        )
      ) : (
        <>
          {mainQuest}
          <Button variant="ghost" title={t('today.switchQuest')} onPress={() => setSwitching(true)} />
        </>
      )}

      <FriendsToday day={d.date} />

      {hasMore ? (
        <View style={styles.section}>
          <AppText variant="label" accessibilityRole="header">{t('today.more')}</AppText>
          {more}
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
  section: {
    gap: spacing.md,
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
