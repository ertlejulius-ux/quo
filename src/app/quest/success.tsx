import { QuestStamp } from '@/components/QuestStamp';
import { ReminderOffer } from '@/components/ReminderOffer';
import { useLocalSearchParams } from 'expo-router';
import { Share2 } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ScrollView, Switch, View, type ViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import type { CompletionResult, StatName } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { FlameIcon, FrozenDayIcon } from '@/components/marks';
import { ParticipationInbox } from '@/components/ParticipationInbox';
import { ShareCard } from '@/components/ShareCard';
import { formatNumber } from '@/i18n/format';
import { shareViewAsImage } from '@/lib/share';
import { useFlag } from '@/store/remote';
import { fonts, layout, makeStyles, spacing, useColors } from '@/theme';
import { closeAll } from '@/lib/nav';

const STATS: StatName[] = ['courage', 'curiosity', 'social', 'explorer'];

type Row = { key: string; label: string; value?: string };

export default function SuccessScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ result: string; photo?: string }>();
  const result = useMemo(() => JSON.parse(params.result ?? '{}') as CompletionResult, [params.result]);
  const shareEnabled = useFlag('share_cards');
  const invitesEnabled = useFlag('invites');
  const cardRef = useRef<ViewInstance>(null);
  const [sharing, setSharing] = useState(false);
  const [withPhoto, setWithPhoto] = useState(false);


  const [details, setDetails] = useState(false);

  // The result is read out once, when it is confirmed.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(
      `${t('success.title')}. +${result.xp_awarded ?? 0} XP.`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => closeAll();
  const badges = result.achievements ?? [];
  const milestone = result.milestone ?? null;
  const boosted = (result.boost_multiplier ?? 1) > 1;
  const gains = STATS.filter((s) => (result.stat_gains?.[s] ?? 0) > 0);

  const lead = result.level_up
    ? t('success.levelUp', { level: result.level })
    : t('success.streakLine', { count: result.streak ?? 0 });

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
        <View style={styles.lead}>
          {result.completion_id ? <QuestStamp level={result.level_up} /> : null}
          <AppText variant="label" accessibilityRole="header">
            {t('success.title')}
          </AppText>
          <AppText variant="display" style={styles.xp}>+{formatNumber(result.xp_awarded ?? 0)} XP</AppText>
          <View style={styles.line}>
            <FlameIcon size={20} color={colors.warm} filled />
            <AppText variant="heading" style={styles.center}>{lead}</AppText>
          </View>
          {result.quest_title ? <AppText variant="secondary" style={styles.center}>{result.quest_title}</AppText> : null}
        </View>

        <ReminderOffer />
        {result.together ? <ParticipationInbox proof={result.completion_id} /> : null}
        <Button variant="ghost" title={t(details ? 'success.less' : shareEnabled ? 'success.details' : 'success.detailsOnly')} onPress={() => setDetails(!details)} />
        {details && <>
          <View style={styles.block}>
            {rows.map((r) => (
              <View key={r.key} style={styles.line}>
                <AppText variant="body" style={styles.flex}>
                  {r.label}
                </AppText>
                {r.value ? <AppText variant="bodyStrong" style={styles.tabular}>{r.value}</AppText> : null}
              </View>
            ))}
            {result.level_up && <View style={styles.line}>
              <FlameIcon size={20} color={colors.warm} filled />
              <AppText variant="bodyStrong" style={styles.flex}>
                {t('success.streakLine', { count: result.streak ?? 0 })}
              </AppText>
            </View>}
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

        </>}
        {shareEnabled && details ? (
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
    width: '100%', maxWidth: 560, alignSelf: 'center',
    flexGrow: 1,
    justifyContent: 'center',
    padding: layout.screenPadding,
    gap: spacing.xxl,
  },
  lead: { gap: spacing.sm, alignItems: 'center', paddingTop: spacing.lg },
  center: { textAlign: 'center', flexShrink: 1 },
  xp: { color: colors.accent, fontVariant: ['tabular-nums'] },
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
    width: '100%', maxWidth: 560, alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
}));
