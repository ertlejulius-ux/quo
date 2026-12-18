import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Share2 } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ScrollView, Switch, View, type ViewInstance } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { fetchMyMap } from '@/api/quests';
import type { CompletionResult, StatName } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { CountUp } from '@/components/CountUp';
import { FlameIcon, FrozenDayIcon } from '@/components/marks';
import { ParticipationInbox } from '@/components/ParticipationInbox';
import { RevealGrid } from '@/components/RevealGrid';
import { ShareCard } from '@/components/ShareCard';
import { useMyProfile } from '@/hooks/queries';
import { formatNumber } from '@/i18n/format';
import { FOG_DEFAULTS } from '@/lib/fog';
import { cityCenters } from '@/lib/geo';
import { requestNotificationPermission } from '@/lib/notifications';
import { registerForPush } from '@/lib/push';
import { queryKeys } from '@/lib/queryClient';
import { cellKeys, newCellsLayout } from '@/lib/reveal';
import { shareViewAsImage } from '@/lib/share';
import { useConfig, useFlag } from '@/store/remote';
import { useRevealStore } from '@/store/reveal';
import { fonts, layout, makeStyles, motion, spacing, useColors } from '@/theme';

const STATS: StatName[] = ['courage', 'curiosity', 'social', 'explorer'];

type Row = { key: string; label: string; value?: string };

export default function SuccessScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ result: string; photo?: string }>();
  const result = useMemo(() => JSON.parse(params.result ?? '{}') as CompletionResult, [params.result]);
  const profile = useMyProfile();
  const shareEnabled = useFlag('share_cards');
  const invitesEnabled = useFlag('invites');
  const pushEnabled = useFlag('push_notifications');
  const cellSizeM = useConfig('map.cell_size_m', FOG_DEFAULTS.cellSizeM);
  const radiusCells = useConfig('map.reveal_radius_cells', FOG_DEFAULTS.radiusCells);
  const before = useRevealStore((s) => s.before);
  const cardRef = useRef<ViewInstance>(null);
  const [sharing, setSharing] = useState(false);
  const [withPhoto, setWithPhoto] = useState(false);
  const [reveal, setReveal] = useState<ReturnType<typeof newCellsLayout>>(null);

  // The new cells: the map before the quest against the map now. Plain squares only.
  const cityId = (profile.data?.city_id ?? 'vienna') as keyof typeof cityCenters;
  useEffect(() => {
    if (!before) return;
    let cancelled = false;
    queryClient
      .fetchQuery({ queryKey: queryKeys.map, queryFn: fetchMyMap, staleTime: 0 })
      .then((map) => {
        if (cancelled) return;
        const center = cityCenters[cityId] ?? cityCenters.vienna;
        const after = cellKeys(map.places, { cellSizeM, radiusCells, refLatitude: center.latitude });
        setReveal(newCellsLayout(before, after));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [before, cellSizeM, radiusCells, cityId, queryClient]);

  // The result is read out once, when it is confirmed.
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    AccessibilityInfo.announceForAccessibility(
      `${t('success.title')}. +${result.xp_awarded ?? 0} XP.`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After the first quest is a good moment to ask for push permission.
  useEffect(() => {
    if (!pushEnabled) return;
    requestNotificationPermission()
      .then((granted) => (granted ? registerForPush() : undefined))
      .catch(() => {});
  }, [pushEnabled]);

  const close = () => router.dismissAll();
  const badges = result.achievements ?? [];
  const milestone = result.milestone ?? null;
  const boosted = (result.boost_multiplier ?? 1) > 1;
  const gains = STATS.filter((s) => (result.stat_gains?.[s] ?? 0) > 0);
  const firstReveal = !!before && before.size === 0;

  // One meaningful change leads. A level beats everything, then a milestone, then the map.
  const lead = result.level_up
    ? t('success.levelUp', { level: result.level })
    : milestone
      ? t('success.milestoneLead', { count: milestone.days })
      : reveal
        ? firstReveal
          ? t('success.firstReveal')
          : t('success.newCells', { count: reveal.cells.length })
        : null;

  // Everything else is one breakdown. Rows without a value for the person are left out.
  const rows: Row[] = [];
  if (result.base_xp) rows.push({ key: 'base', label: t('success.rowQuest'), value: `+${formatNumber(result.base_xp)}` });
  if (boosted) {
    rows.push({
      key: 'boost',
      label: t('success.rowBoost', { multiplier: formatNumber(result.boost_multiplier ?? 1, { maximumFractionDigits: 1 }) }),
      value: result.bonus_xp ? `+${formatNumber(result.bonus_xp)}` : undefined,
    });
  }
  if (result.coop_xp) {
    rows.push({
      key: 'coop',
      label: t('success.rowCoop', { names: (result.coop_partners ?? []).map((p) => p.display_name).join(', ') }),
      value: `+${formatNumber(result.coop_xp)}`,
    });
  }
  if (result.referral_xp) rows.push({ key: 'referral', label: t('success.rowReferral'), value: `+${formatNumber(result.referral_xp)}` });
  if (milestone) {
    rows.push({
      key: 'milestone',
      label:
        milestone.freezes > 0
          ? t('success.rowMilestoneFreezes', { days: milestone.days, count: milestone.freezes })
          : t('success.rowMilestone', { days: milestone.days }),
      value: milestone.xp ? `+${formatNumber(milestone.xp)}` : undefined,
    });
  }

  const shareHeadline = milestone
    ? t('share.cardMilestone', { count: milestone.days })
    : result.level_up
      ? t('success.levelUp', { level: result.level })
      : undefined;

  async function onShare() {
    setSharing(true);
    try {
      await shareViewAsImage(
        cardRef,
        t('share.resultMessage', { xp: result.xp_awarded ?? 0, code: result.invite_code ?? '' }),
      );
    } finally {
      setSharing(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Animated.View entering={motion.pop} style={styles.lead}>
          <AppText variant="label" accessibilityRole="header">
            {t('success.title')}
          </AppText>
          <CountUp value={result.xp_awarded ?? 0} prefix="+" suffix=" XP" variant="display" style={styles.xp} />
          {lead ? (
            <AppText variant="heading" accessibilityLiveRegion="polite">
              {lead}
            </AppText>
          ) : null}
          <AppText variant="secondary">{t('success.dry')}</AppText>
        </Animated.View>

        {result.together ? <ParticipationInbox proof={result.completion_id} /> : null}
        {reveal ? (
          <View style={styles.reveal}>
            <RevealGrid cells={reveal.cells} cols={reveal.cols} rows={reveal.rows} />
            <AppText variant="secondary" style={styles.flex}>
              {firstReveal ? t('success.firstReveal') : t('success.newCellsLong', { count: reveal.cells.length })}
            </AppText>
          </View>
        ) : null}

        <View style={styles.block}>
          {rows.map((r) => (
            <View key={r.key} style={styles.line}>
              <AppText variant="body" style={styles.flex}>
                {r.label}
              </AppText>
              {r.value ? <AppText variant="bodyStrong" style={styles.tabular}>{r.value}</AppText> : null}
            </View>
          ))}
          <View style={styles.line}>
            <FlameIcon size={20} color={colors.warm} filled />
            <AppText variant="bodyStrong" style={styles.flex}>
              {t('success.streakLine', { count: result.streak ?? 0 })}
            </AppText>
          </View>
          {result.freeze_used ? (
            <View style={styles.line}>
              <FrozenDayIcon size={20} color={colors.muted} />
              <AppText variant="body" style={styles.flex}>
                {t('success.freezeUsed')}
              </AppText>
            </View>
          ) : null}
          {gains.length > 0 ? (
            <View style={styles.line}>
              <AppText variant="body" style={styles.flex}>
                {gains.map((s) => `${t(`stats.${s}`)} +${result.stat_gains[s]}`).join(', ')}
              </AppText>
            </View>
          ) : null}
        </View>

        {badges.length > 0 ? (
          <View style={styles.block}>
            <AppText variant="label">{t('success.badgesTitle', { count: badges.length })}</AppText>
            {badges.map((b) => (
              <View key={b.id} style={styles.line}>
                <Badge icon={b.icon} earned size={44} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{b.title}</AppText>
                  <AppText variant="secondary">{b.description}</AppText>
                </View>
                {b.reward_xp > 0 ? <AppText variant="bodyStrong" style={styles.tabular}>+{b.reward_xp}</AppText> : null}
              </View>
            ))}
          </View>
        ) : null}

        {shareEnabled ? (
          <View style={styles.block}>
            <AppText variant="label">{t('share.title')}</AppText>
            <AppText variant="secondary">{t('share.previewNote')}</AppText>
            <ShareCard
              ref={cardRef}
              xp={result.xp_awarded ?? 0}
              streak={result.streak ?? 0}
              headline={shareHeadline}
              inviteCode={invitesEnabled ? result.invite_code : null}
              photoUri={withPhoto ? params.photo : null}
            />
            {params.photo ? (
              <View style={styles.line}>
                <AppText variant="body" style={styles.flex}>
                  {t('share.withPhoto')}
                </AppText>
                <Switch
                  value={withPhoto}
                  onValueChange={setWithPhoto}
                  accessibilityLabel={t('share.withPhoto')}
                  trackColor={{ true: colors.accent, false: colors.line }}
                  thumbColor={colors.surface}
                />
              </View>
            ) : null}
            <Button
              title={t('share.button')}
              variant="secondary"
              icon={<Share2 size={18} color={colors.text} />}
              onPress={onShare}
              loading={sharing}
            />
          </View>
        ) : null}
      </ScrollView>
      <View style={styles.footer}>
        <Button title={t('common.done')} onPress={close} />
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: {
    padding: layout.screenPadding,
    gap: spacing.xxl,
  },
  lead: { gap: spacing.sm, paddingTop: spacing.xxl },
  xp: { color: colors.accent, fontVariant: ['tabular-nums'] },
  reveal: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  block: {
    gap: spacing.md,
    paddingTop: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  tabular: { fontFamily: fonts.bodySemiBold, fontVariant: ['tabular-nums'] },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
}));
