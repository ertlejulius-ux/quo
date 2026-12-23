import { useMutation } from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import {
  Award,
  CalendarDays,
  CalendarPlus,
  ChartColumn,
  TrendingUp,
  Flag,
  Languages,
  Megaphone,
  ScrollText,
  Send,
  Settings2,
  ShieldCheck,
  Target,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fetchDashboard, setLikeEveryone } from '@/api/admin';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { useAdminQuery } from '@/components/admin/useAdmin';
import { SettingsRow } from '@/components/SettingsRow';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useChoices } from '@/hooks/choices';
import { formatDate, formatNumber } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { useStaffRole } from '@/store/remote';
import { fonts, makeStyles, radius, spacing, useColors } from '@/theme';

type MenuItem = { href: Href; icon: LucideIcon; label: string; text: string; adminOnly?: boolean };

// Start page of the admin area: numbers of the day and all tools.
export default function AdminHome() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const role = useStaffRole();
  const dash = useAdminQuery(['dashboard'], fetchDashboard);

  const menu: MenuItem[] = [
    { href: '/admin/growth', icon: TrendingUp, label: t('admin.menu.growth'), text: t('admin.menu.growthText') },
    { href: '/admin/events', icon: CalendarPlus, label: t('admin.menu.events'), text: t('admin.menu.eventsText') },
    { href: '/admin/reports', icon: ShieldCheck, label: t('admin.menu.reports'), text: t('admin.menu.reportsText') },
    { href: '/admin/users', icon: Users, label: t('admin.menu.users'), text: t('admin.menu.usersText') },
    { href: '/admin/quests', icon: Target, label: t('admin.menu.quests'), text: t('admin.menu.questsText'), adminOnly: true },
    { href: '/admin/schedule', icon: CalendarDays, label: t('admin.menu.schedule'), text: t('admin.menu.scheduleText'), adminOnly: true },
    { href: '/admin/live', icon: Zap, label: t('admin.menu.live'), text: t('admin.menu.liveText'), adminOnly: true },
    { href: '/admin/announcements', icon: Megaphone, label: t('admin.menu.announcements'), text: t('admin.menu.announcementsText'), adminOnly: true },
    { href: '/admin/broadcast', icon: Send, label: t('admin.menu.broadcast'), text: t('admin.menu.broadcastText'), adminOnly: true },
    { href: '/admin/flags', icon: Flag, label: t('admin.menu.flags'), text: t('admin.menu.flagsText'), adminOnly: true },
    { href: '/admin/config', icon: Settings2, label: t('admin.menu.config'), text: t('admin.menu.configText'), adminOnly: true },
    { href: '/admin/texts', icon: Languages, label: t('admin.menu.texts'), text: t('admin.menu.textsText'), adminOnly: true },
    { href: '/admin/achievements', icon: Award, label: t('admin.menu.achievements'), text: t('admin.menu.achievementsText'), adminOnly: true },
    { href: '/admin/tiers', icon: ChartColumn, label: t('admin.menu.tiers'), text: t('admin.menu.tiersText'), adminOnly: true },
    { href: '/admin/audit', icon: ScrollText, label: t('admin.menu.audit'), text: t('admin.menu.auditText'), adminOnly: true },
  ];

  const d = dash.data;
  const pct = (v: number | null) => (v === null || v === undefined ? '–' : `${formatNumber(v)} %`);

  return (
    <AdminScreen title={t('admin.title')} refreshing={dash.isRefetching} onRefresh={() => dash.refetch()}>
      <AppText variant="secondary">
        {t(role === 'admin' ? 'admin.roleAdmin' : 'admin.roleModerator')}
      </AppText>
      {role === 'admin' ? <LikeEveryone /> : null}

      {dash.isPending ? (
        <LoadingView />
      ) : dash.isError ? (
        <ErrorView error={dash.error} onRetry={() => dash.refetch()} />
      ) : d ? (
        <>
          <View style={styles.grid}>
            <Kpi label={t('admin.kpi.activeToday')} value={d.active_today} />
            <Kpi label={t('admin.kpi.completionsToday')} value={d.completions_today} />
            <Kpi label={t('admin.kpi.newToday')} value={d.users_new_today} />
            <Kpi label={t('admin.kpi.active7d')} value={d.active_7d} />
            <Kpi label={t('admin.kpi.active30d')} value={d.active_30d} />
            <Kpi label={t('admin.kpi.usersTotal')} value={d.users_total} />
            <Kpi label={t('admin.kpi.retentionD1')} text={pct(d.retention_d1)} />
            <Kpi label={t('admin.kpi.retentionD7')} text={pct(d.retention_d7)} />
            <Kpi label={t('admin.kpi.openReports')} value={d.open_reports} alert={d.open_reports > 0} />
            <Kpi label={t('admin.kpi.referrals7d')} value={d.referrals_7d} />
            <Kpi label={t('admin.kpi.streaks7')} value={d.streaks_7plus} />
            <Kpi label={t('admin.kpi.pushDevices')} value={d.push_devices} />
          </View>

          {d.daily?.length ? (
            <Card>
              <AppText variant="heading">{t('admin.daily.title')}</AppText>
              <View style={styles.tableRow}>
                <AppText variant="label" style={styles.colDate}>
                  {t('admin.daily.date')}
                </AppText>
                <AppText variant="label" style={styles.col}>
                  {t('admin.daily.active')}
                </AppText>
                <AppText variant="label" style={styles.col}>
                  {t('admin.daily.quests')}
                </AppText>
                <AppText variant="label" style={styles.col}>
                  {t('admin.daily.new')}
                </AppText>
              </View>
              {[...d.daily].reverse().map((day) => (
                <View key={day.date} style={styles.tableRow}>
                  <AppText variant="body" style={styles.colDate}>
                    {formatDate(new Date(`${day.date}T12:00:00Z`), { weekday: 'short', day: 'numeric', month: 'numeric' })}
                  </AppText>
                  <AppText variant="bodyStrong" style={styles.col}>
                    {formatNumber(day.active_users)}
                  </AppText>
                  <AppText variant="body" style={styles.col}>
                    {formatNumber(day.completions)}
                  </AppText>
                  <AppText variant="body" style={styles.col}>
                    {formatNumber(day.new_users)}
                  </AppText>
                </View>
              ))}
            </Card>
          ) : null}

          {d.top_quests_7d.length ? (
            <Card>
              <AppText variant="heading">{t('admin.topQuests')}</AppText>
              {d.top_quests_7d.map((q) => (
                <View key={q.id} style={styles.between}>
                  <AppText variant="body" style={styles.flex} numberOfLines={1}>
                    {q.title}
                  </AppText>
                  <AppText variant="bodyStrong">{formatNumber(q.count)}</AppText>
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      <AppText variant="heading" style={styles.menuTitle}>
        {t('admin.tools')}
      </AppText>
      {menu
        .filter((m) => !m.adminOnly || role === 'admin')
        .map((m) => (
          <AdminRow
            key={String(m.href)}
            title={m.label}
            subtitle={m.text}
            left={
              <View style={styles.icon}>
                <m.icon size={20} color={colors.onAccent} />
              </View>
            }
            onPress={() => router.push(m.href)}
          />
        ))}
      <AppText variant="label" style={styles.footer}>
        {t('admin.footer')}
      </AppText>
    </AdminScreen>
  );
}

// On: the dice, the distance from home and everything else work as for other people.
function LikeEveryone() {
  const { t } = useTranslation();
  const day = useChoices();
  const save = useMutation({
    mutationFn: async (on: boolean) => {
      await setLikeEveryone(on);
      await day.refetch();
    },
    onError: (e) => Alert.alert(errorMessage(e)),
  });
  if (!day.data) return null;
  return (
    <Card>
      <SettingsRow
        label={t('admin.likeEveryone')}
        description={t('admin.likeEveryoneText')}
        value={save.isPending ? save.variables : !day.data.test_mode}
        onValueChange={(on) => { if (!save.isPending) save.mutate(on); }}
      />
    </Card>
  );
}

function Kpi({ label, value, text, alert }: { label: string; value?: number; text?: string; alert?: boolean }) {
  const styles = useStyles();
  const shown = text ?? formatNumber(value ?? 0);
  return (
    <View style={[styles.kpi, alert && styles.kpiAlert]} accessible accessibilityLabel={`${label}: ${shown}`}>
      <AppText style={[styles.kpiValue, alert && styles.kpiValueAlert]}>{shown}</AppText>
      <AppText variant="label" numberOfLines={2}>
        {label}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  kpi: {
    width: '31.8%',
    backgroundColor: colors.surface,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.md,
    gap: 2,
  },
  kpiAlert: { borderColor: colors.warm },
  kpiValue: { fontFamily: fonts.headingBold, fontSize: 22, lineHeight: 28, color: colors.text },
  kpiValueAlert: { color: colors.warm },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  colDate: { flex: 1.4 },
  col: { flex: 1, textAlign: 'right' },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  flex: { flex: 1 },
  menuTitle: { marginTop: spacing.md },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.accentDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { textAlign: 'center', marginTop: spacing.lg },
}));
