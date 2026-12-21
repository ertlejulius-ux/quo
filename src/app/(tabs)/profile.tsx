import { router } from 'expo-router';
import { Settings } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { StatName } from '@/api/types';
import { AchievementGrid } from '@/components/AchievementGrid';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { InviteCard } from '@/components/InviteCard';
import { MemoryJournal } from '@/components/MemoryJournal';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { FlameIcon, FrozenDayIcon, RevealIcon } from '@/components/marks';
import { StatBar } from '@/components/StatBar';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { WeekLine } from '@/components/WeekLine';
import { useAchievements, useMyProfile, useProgress } from '@/hooks/queries';
import { formatDate, formatNumber } from '@/i18n/format';
import { useFlag } from '@/store/remote';
import { type Colors, fonts, makeStyles, spacing, useColors } from '@/theme';

const statList = (colors: Colors): { key: StatName; color: string }[] => [
  { key: 'courage', color: colors.accent },
  { key: 'curiosity', color: colors.accent },
  { key: 'social', color: colors.accent },
  { key: 'explorer', color: colors.accent },
];

export default function ProfileScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const profile = useMyProfile();
  const progress = useProgress();
  const achievementsEnabled = useFlag('achievements');
  const shopEnabled = useFlag('xp_shop');
  const achievements = useAchievements();

  const settingsButton = (
    <IconButton
      icon={<Settings size={24} color={colors.text} />}
      onPress={() => router.push('/settings')}
      accessibilityLabel={t('settings.title')}
    />
  );

  if (progress.isPending || !profile.data) {
    return (
      <Screen title={t('profile.title')} headerRight={settingsButton}>
        <LoadingView />
      </Screen>
    );
  }
  if (progress.isError) {
    return (
      <Screen title={t('profile.title')} headerRight={settingsButton}>
        <ErrorView error={progress.error} onRetry={() => progress.refetch()} />
      </Screen>
    );
  }

  const me = profile.data;
  const p = progress.data;
  const maxStat = Math.max(10, ...Object.values(p.stats));
  const levelValue = (p.xp_total - p.level_xp_start) / Math.max(1, p.level_xp_next - p.level_xp_start);
  const todayKey = p.today ?? p.week.find((d) => !d.done && !d.frozen)?.date ?? '';
  const monthName = formatDate(new Date(`${p.month.start}T12:00:00Z`), { month: 'long' });

  const stats = (
    <>
      <Section title={t('profile.statsTitle')}>
        {statList(colors).map((s) => (
          <StatBar key={s.key} label={t(`stats.${s.key}`)} value={p.stats[s.key]} max={maxStat} color={s.color} />
        ))}
      </Section>

      {achievementsEnabled && achievements.data?.length ? (
        <Section
          title={t('achievements.title')}
          aside={`${achievements.data.filter((a) => a.unlocked_at).length} / ${achievements.data.length}`}
        >
          <AchievementGrid
            achievements={[...achievements.data].sort((a, b) => Number(!!b.unlocked_at) - Number(!!a.unlocked_at))}
            showProgress
            limit={8}
          />
          <Button title={t('achievements.showAll')} variant="ghost" onPress={() => router.push('/achievements')} />
        </Section>
      ) : null}

      <Section title={t('profile.explorerTitle')}>
        <View style={styles.between}>
          <View style={styles.streakRow}>
            <RevealIcon size={20} color={colors.accent} />
            <AppText variant="body">{t('profile.places')}</AppText>
          </View>
          <AppText variant="bodyStrong" style={styles.tabular}>
            {formatNumber(p.places_count)}
          </AppText>
        </View>
        {p.districts_total > 0 && <>
        <View style={styles.between}>
          <AppText variant="body">{t('profile.districts')}</AppText>
          <AppText variant="bodyStrong" style={styles.tabular}>
            {p.districts_discovered} / {p.districts_total}
          </AppText>
        </View>
        <ProgressBar
          value={p.districts_total ? p.districts_discovered / p.districts_total : 0}
          color={colors.accent}
          accessibilityLabel={t('profile.districtsA11y', { count: p.districts_discovered, total: p.districts_total })}
        />
        </>}
      </Section>

      <Section title={t('profile.monthTitle', { month: monthName })}>
        <View style={styles.monthGrid}>
          <MonthStat label={t('profile.monthQuests')} value={p.month.quests} />
          <MonthStat label={t('profile.monthXp')} value={p.month.xp} />
          <MonthStat label={t('profile.monthDays')} value={p.month.active_days} />
          {p.districts_total > 0 && <MonthStat label={t('profile.monthDistricts')} value={p.month.new_districts} />}
        </View>
      </Section>

      <InviteCard index={4} />
    </>
  );
  return (
    <Screen
      detail={{ title: t('profile.statsTitle'), content: stats }}
      title={t('profile.title')}
      headerRight={settingsButton}
      onRefresh={() => progress.refetch()}
    >
      <View style={styles.identity}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('settings.editProfile')} onPress={() => router.push('/settings/edit-profile')}>
          <Avatar name={me.display_name ?? '?'} path={me.avatar_path} size={64} />
        </Pressable>
        <View style={styles.flex}>
          <AppText variant="title">{me.display_name}</AppText>
          <AppText variant="secondary">@{me.username}</AppText>
          <AppText variant="label">
            {t(`cities.${me.city_id ?? 'vienna'}`)} · {t('profile.memberSince', { date: formatDate(new Date(me.created_at), { month: 'long', year: 'numeric' }) })}
          </AppText>
        </View>
      </View>

      <View style={styles.levelBlock}>
        <View style={styles.between}>
          <AppText style={styles.levelNumber}>{t('progress.level', { level: p.level })}</AppText>
          <AppText variant="secondary" style={styles.tabular}>
            {formatNumber(p.xp_total)} / {formatNumber(p.level_xp_next)} XP
          </AppText>
        </View>
        {shopEnabled && (
          <Pressable accessibilityRole="button" onPress={() => router.push('/settings/shop')} style={{minHeight:44,justifyContent:'center'}}>
            <AppText variant="bodyStrong" style={{color:colors.accent}}>{t('shop.link')}</AppText>
          </Pressable>
        )}
        <ProgressBar value={levelValue} accessibilityLabel={t('progress.levelA11y', { level: p.level })} />
      </View>

      <Section title={t('profile.weekTitle')}>
        <WeekLine week={p.week} today={todayKey} />
        <View style={styles.streakRow}>
          <FlameIcon size={20} color={colors.warm} filled={p.current_streak > 0} />
          <AppText variant="bodyStrong" style={styles.tabular}>
            {t('profile.streakDays', { count: p.current_streak })}
          </AppText>
          <AppText variant="secondary" style={styles.flexEnd}>
            {t('profile.longestStreak', { count: p.longest_streak })}
          </AppText>
        </View>
        {p.max_freezes ? (
          <View style={styles.streakRow}>
            <FrozenDayIcon size={20} color={colors.muted} />
            <AppText variant="secondary" style={styles.flex}>
              {t('today.freezes', { count: p.streak_freezes ?? 0, max: p.max_freezes })}
            </AppText>
          </View>
        ) : null}
      </Section>

      <MemoryJournal current={p.month.start} joined={me.created_at} />

    </Screen>
  );
}

// A section is a heading, some space and a hairline above it. No card.
function Section({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <View style={styles.between}>
        <AppText variant="heading" accessibilityRole="header">
          {title}
        </AppText>
        {aside ? <AppText variant="secondary">{aside}</AppText> : null}
      </View>
      {children}
    </View>
  );
}

function MonthStat({ label, value }: { label: string; value: number }) {
  const styles = useStyles();
  return (
    <View style={styles.monthStat}>
      <AppText style={styles.monthValue}>{formatNumber(value)}</AppText>
      <AppText variant="label">{label}</AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  identity: {
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  flex: { flex: 1, gap: 2 },
  flexEnd: { flex: 1, textAlign: 'right' },
  tabular: { fontVariant: ['tabular-nums'] },
  levelBlock: {
    gap: spacing.sm,
  },
  levelNumber: {
    fontFamily: fonts.headingBold,
    fontSize: 28,
    lineHeight: 34,
    color: colors.text,
  },
  section: {
    gap: spacing.md,
    paddingTop: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.lg,
  },
  monthStat: {
    width: '50%',
    gap: 2,
  },
  monthValue: {
    fontFamily: fonts.headingBold,
    fontSize: 24,
    lineHeight: 30,
    color: colors.text,
  },
}));
