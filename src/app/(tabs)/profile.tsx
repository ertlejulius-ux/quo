import { router } from 'expo-router';
import { Settings, Snowflake } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { StatName } from '@/api/types';
import { AchievementGrid } from '@/components/AchievementGrid';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CountUp } from '@/components/CountUp';
import { IconButton } from '@/components/IconButton';
import { InviteCard } from '@/components/InviteCard';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { StatBar } from '@/components/StatBar';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useAchievements, useMyProfile, useProgress } from '@/hooks/queries';
import { formatDate, formatNumber } from '@/i18n/format';
import { useFlag } from '@/store/remote';
import { type Colors, fonts, makeStyles, spacing, useColors } from '@/theme';

const statList = (colors: Colors): { key: StatName; color: string }[] => [
  { key: 'courage', color: colors.warm },
  { key: 'curiosity', color: colors.accent },
  { key: 'social', color: colors.text },
  { key: 'explorer', color: colors.muted },
];

export default function ProfileScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const profile = useMyProfile();
  const progress = useProgress();
  const achievementsEnabled = useFlag('achievements');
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
  const monthName = formatDate(new Date(`${p.month.start}T12:00:00Z`), { month: 'long' });

  return (
    <Screen
      title={t('profile.title')}
      headerRight={settingsButton}
      refreshing={progress.isRefetching}
      onRefresh={() => progress.refetch()}
    >
      <View style={styles.identity}>
        <Avatar name={me.display_name ?? '?'} path={me.avatar_path} size={72} />
        <View style={styles.flex}>
          <AppText variant="heading">{me.display_name}</AppText>
          <AppText variant="secondary">@{me.username}</AppText>
          <AppText variant="label">
            {t(`cities.${me.city_id ?? 'vienna'}`)} · {t('profile.memberSince', { date: formatDate(new Date(me.created_at), { month: 'long', year: 'numeric' }) })}
          </AppText>
        </View>
      </View>

      {/* Three key numbers */}
      <View style={styles.metrics}>
        <Metric label={t('profile.level')} value={p.level} />
        <Metric label={t('profile.xp')} value={p.xp_total} />
        <Metric label={t('profile.streak')} value={p.current_streak} accent />
      </View>

      <Card index={0}>
        <View style={styles.between}>
          <AppText variant="bodyStrong">{t('progress.level', { level: p.level })}</AppText>
          <AppText variant="secondary">
            {formatNumber(p.xp_total)} / {formatNumber(p.level_xp_next)} XP
          </AppText>
        </View>
        <ProgressBar value={levelValue} accessibilityLabel={t('progress.levelA11y', { level: p.level })} />
        <AppText variant="label">{t('profile.longestStreak', { count: p.longest_streak })}</AppText>
        {p.max_freezes ? (
          <View style={styles.freezeRow}>
            <Snowflake size={16} color={colors.accent} />
            <AppText variant="secondary">
              {t('today.freezes', { count: p.streak_freezes ?? 0, max: p.max_freezes })}
            </AppText>
          </View>
        ) : null}
      </Card>

      {achievementsEnabled && achievements.data?.length ? (
        <Card index={1}>
          <View style={styles.between}>
            <AppText variant="heading" accessibilityRole="header">
              {t('achievements.title')}
            </AppText>
            <AppText variant="secondary">
              {achievements.data.filter((a) => a.unlocked_at).length} / {achievements.data.length}
            </AppText>
          </View>
          <AchievementGrid
            achievements={[...achievements.data].sort((a, b) => Number(!!b.unlocked_at) - Number(!!a.unlocked_at))}
            showProgress={false}
            limit={8}
          />
          <Button title={t('achievements.showAll')} variant="ghost" onPress={() => router.push('/achievements')} />
        </Card>
      ) : null}

      <Card index={1}>
        <AppText variant="heading" accessibilityRole="header">
          {t('profile.statsTitle')}
        </AppText>
        {statList(colors).map((s) => (
          <StatBar key={s.key} label={t(`stats.${s.key}`)} value={p.stats[s.key]} max={maxStat} color={s.color} />
        ))}
      </Card>

      <Card index={2}>
        <AppText variant="heading" accessibilityRole="header">
          {t('profile.explorerTitle')}
        </AppText>
        <View style={styles.between}>
          <AppText variant="body">{t('profile.places')}</AppText>
          <AppText variant="bodyStrong">{formatNumber(p.places_count)}</AppText>
        </View>
        <View style={styles.between}>
          <AppText variant="body">{t('profile.districts')}</AppText>
          <AppText variant="bodyStrong">
            {p.districts_discovered} / {p.districts_total}
          </AppText>
        </View>
        <ProgressBar
          value={p.districts_total ? p.districts_discovered / p.districts_total : 0}
          color={colors.accent}
          accessibilityLabel={t('profile.districtsA11y', { count: p.districts_discovered, total: p.districts_total })}
        />
      </Card>

      <Card index={3}>
        <AppText variant="heading" accessibilityRole="header">
          {t('profile.monthTitle', { month: monthName })}
        </AppText>
        <View style={styles.monthGrid}>
          <MonthStat label={t('profile.monthQuests')} value={p.month.quests} />
          <MonthStat label={t('profile.monthXp')} value={p.month.xp} />
          <MonthStat label={t('profile.monthDays')} value={p.month.active_days} />
          <MonthStat label={t('profile.monthDistricts')} value={p.month.new_districts} />
        </View>
      </Card>

      <InviteCard index={4} />
    </Screen>
  );
}

function Metric({ label, value, accent = false }: { label: string; value: number; accent?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.metric} accessible accessibilityLabel={`${label}: ${formatNumber(value)}`}>
      <CountUp value={value} variant="title" style={accent ? styles.accent : styles.metricValue} />
      <AppText variant="label">{label}</AppText>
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  flex: { flex: 1, gap: 2 },
  metrics: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  metric: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    gap: spacing.xs,
  },
  metricValue: {
    fontFamily: fonts.headingBold,
  },
  accent: {
    fontFamily: fonts.headingBold,
    color: colors.warm,
  },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  freezeRow: {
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
