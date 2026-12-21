import { router } from 'expo-router';
import { Settings } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View, ScrollView } from 'react-native';
import { Pressable } from '@/components/Pressable';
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
import { FlameIcon, RevealIcon } from '@/components/marks';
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
      </Section>

      <Section title={t('profile.monthTitle', { month: monthName })}>
        <View style={styles.monthGrid}>
          <MonthStat label={t('profile.monthQuests')} value={p.month.quests} />
          <MonthStat label={t('profile.monthXp')} value={p.month.xp} />
          <MonthStat label={t('profile.monthDays')} value={p.month.active_days} />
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
      scroll={false}
    >
      <View style={styles.identity}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('settings.editProfile')} onPress={() => router.push('/settings/edit-profile')}>
          <Avatar name={me.display_name ?? '?'} path={me.avatar_path} size={88} />
        </Pressable>
        <AppText variant="title" style={styles.centerText}>{me.display_name}</AppText>
        <AppText variant="secondary" style={styles.centerText}>
          @{me.username} · {t(`cities.${me.city_id ?? 'vienna'}`)}
        </AppText>
      </View>

      {/* Three numbers at a glance, nothing else competes with them. */}
      <View style={styles.glance}>
        <Glance value={formatNumber(p.level)} label={t('profile.glanceLevel')} />
        <View style={styles.divider} />
        <Glance value={formatNumber(p.current_streak)} label={t('profile.glanceStreak')}
          icon={<FlameIcon size={18} color={colors.warm} filled={p.current_streak > 0} />} />
        <View style={styles.divider} />
        <Glance value={formatNumber(p.month.quests)} label={t('profile.glanceMonth', { month: monthName })} />
      </View>

      <View style={styles.levelBlock}>
        <ProgressBar value={levelValue} accessibilityLabel={t('progress.levelA11y', { level: p.level })} />
        <AppText variant="label" style={[styles.muted, styles.centerText, styles.tabular]}>
          {t('profile.toNextLevel', { xp: formatNumber(Math.max(0, p.level_xp_next - p.xp_total)), level: p.level + 1 })}
        </AppText>
        {shopEnabled && (
          <Pressable accessibilityRole="button" onPress={() => router.push('/settings/shop')} style={styles.shop}>
            <AppText variant="label" style={{ color: colors.accent }}>{t('shop.link')}</AppText>
          </Pressable>
        )}
      </View>

      <Section title={t('profile.weekTitle')}>
        <WeekLine compact week={p.week} today={todayKey} />
        <AppText variant="label" style={styles.muted}>
          {t('profile.longestStreak', { count: p.longest_streak })}
          {p.max_freezes ? ' · ' + t('profile.freezesShort', { count: p.streak_freezes ?? 0, max: p.max_freezes }) : ''}
        </AppText>
      </Section>

      {/* The photo journal is a list, so only it scrolls. */}
      <ScrollView style={styles.journal} showsVerticalScrollIndicator={false}>
        <MemoryJournal current={p.month.start} joined={me.created_at} />
      </ScrollView>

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

function Glance({ value, label, icon }: { value: string; label: string; icon?: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.glanceItem} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={styles.glanceValueRow}>
        {icon}
        <AppText style={styles.glanceValue}>{value}</AppText>
      </View>
      <AppText variant="label" style={[styles.muted, styles.centerText]} numberOfLines={1}>{label}</AppText>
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
  journal: { flex: 1 },
  identity: {
    paddingTop: spacing.md,
    alignItems: 'center',
    gap: spacing.xs,
  },
  centerText: { textAlign: 'center' },
  muted: { color: colors.muted },
  glance: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.lg,
    borderRadius: 22,
    backgroundColor: colors.surface,
  },
  glanceItem: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: spacing.xs },
  glanceValueRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  glanceValue: { fontFamily: fonts.headingBold, fontSize: 28, lineHeight: 34, color: colors.text, fontVariant: ['tabular-nums'] },
  divider: { width: 1, alignSelf: 'stretch', marginVertical: spacing.xs, backgroundColor: colors.line },
  shop: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  flexEnd: { flex: 1, textAlign: 'right' },
  tabular: { fontVariant: ['tabular-nums'] },
  levelBlock: {
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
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
