import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fetchGrowth, type Ratio } from '@/api/admin';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { useAdminQuery } from '@/components/admin/useAdmin';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { formatNumber } from '@/i18n/format';
import { fonts, makeStyles, radius, spacing } from '@/theme';

// The 90-day goal: this many people active in a week at one place.
const GOAL_ACTIVE = 500;

type Direction = 'higher' | 'lower';

type MetricId = 'activation' | 'retentionD1' | 'retentionD7' | 'retentionD30' | 'quests' | 'invites' | 'reports';
type MetricProps = { id: MetricId; value: number | null; cohort?: number; goal: number; direction: Direction };

function Metric({ id, value, cohort, goal, direction }: MetricProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const isPercent = id === 'activation' || id.startsWith('retention');
  const shown = value === null ? '–' : `${formatNumber(value)}${isPercent ? ' %' : ''}`;
  const reached = value !== null && (direction === 'higher' ? value >= goal : value <= goal);
  const goalText = `${direction === 'higher' ? '≥' : '≤'} ${formatNumber(goal)}${isPercent ? ' %' : ''}`;
  return (
    <Card>
      <View style={styles.between}>
        <AppText variant="heading" style={styles.flex}>{t(`admin.growth.${id}.title` as const)}</AppText>
        <AppText style={[styles.value, value !== null && (reached ? styles.good : styles.open)]}>{shown}</AppText>
      </View>
      <AppText variant="secondary">{t(`admin.growth.${id}.text` as const)}</AppText>
      <AppText variant="label">
        {t('admin.growth.target', { goal: goalText })}
        {cohort !== undefined ? ` · ${t('admin.growth.cohort', { count: cohort })}` : ''}
      </AppText>
      {value === null && cohort !== undefined ? (
        <AppText variant="label">{t('admin.growth.tooFew')}</AppText>
      ) : null}
    </Card>
  );
}

// The five numbers that show whether the app works. Targets are rules of thumb,
// not facts: adjust them as soon as real data exists.
export default function AdminGrowth() {
  const styles = useStyles();
  const { t } = useTranslation();
  const growth = useAdminQuery(['growth'], fetchGrowth);
  const g = growth.data;

  const ratio = (r: Ratio) => ({ value: r.pct, cohort: r.cohort });

  return (
    <AdminScreen title={t('admin.growth.title')} refreshing={growth.isRefetching} onRefresh={() => growth.refetch()}>
      <AppText variant="secondary">{t('admin.growth.intro')}</AppText>
      {growth.isPending ? (
        <LoadingView />
      ) : growth.isError ? (
        <ErrorView error={growth.error} onRetry={() => growth.refetch()} />
      ) : g ? (
        <>
          <Card>
            <AppText variant="label">{t('admin.growth.goal')}</AppText>
            <View style={styles.between}>
              <AppText style={styles.big}>{formatNumber(g.active_7d)}</AppText>
              <AppText variant="secondary">{t('admin.growth.of', { goal: formatNumber(GOAL_ACTIVE) })}</AppText>
            </View>
            <View style={styles.track} accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: GOAL_ACTIVE, now: Math.min(g.active_7d, GOAL_ACTIVE) }}>
              <View style={[styles.fill, { width: `${Math.min(100, (g.active_7d / GOAL_ACTIVE) * 100)}%` }]} />
            </View>
            <AppText variant="label">{t('admin.growth.month', { count: g.active_30d })}</AppText>
          </Card>

          <Metric id="activation" {...ratio(g.activation)} goal={40} direction="higher" />
          <Metric id="retentionD1" {...ratio(g.retention.d1)} goal={40} direction="higher" />
          <Metric id="retentionD7" {...ratio(g.retention.d7)} goal={20} direction="higher" />
          <Metric id="retentionD30" {...ratio(g.retention.d30)} goal={10} direction="higher" />
          <Metric id="quests" value={g.quests_per_active} goal={3} direction="higher" />
          <Metric id="invites" value={g.invites_per_active} goal={0.5} direction="higher" />
          <Metric id="reports" value={g.reports_per_100_posts} goal={2} direction="lower" />

          {g.by_city.length ? (
            <Card>
              <AppText variant="heading">{t('admin.growth.places')}</AppText>
              {g.by_city.map((c) => (
                <View key={c.city_id} style={styles.between}>
                  <AppText variant="body" style={styles.flex} numberOfLines={1}>{t(`cities.${c.city_id}`)}</AppText>
                  <AppText variant="bodyStrong">{formatNumber(c.active_7d)}</AppText>
                </View>
              ))}
            </Card>
          ) : null}
          <AppText variant="label">{t('admin.growth.privacy')}</AppText>
        </>
      ) : null}
    </AdminScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  flex: { flex: 1 },
  big: { fontFamily: fonts.headingBold, fontSize: 40, lineHeight: 46, color: colors.text },
  value: { fontFamily: fonts.headingBold, fontSize: 24, lineHeight: 30, color: colors.text },
  good: { color: colors.accent },
  open: { color: colors.warm },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.pill, backgroundColor: colors.accent },
}));
