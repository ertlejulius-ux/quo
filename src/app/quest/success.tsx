import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Flame, Gift, Handshake, Share2, Snowflake, Swords, Zap } from 'lucide-react-native';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ScrollView, View, type ViewInstance } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import type { CompletionResult, StatName } from '@/api/types';
import { AppText } from '@/components/AppText';
import { BadgeIcon } from '@/components/BadgeIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { CountUp } from '@/components/CountUp';
import { ShareCard } from '@/components/ShareCard';
import { formatNumber } from '@/i18n/format';
import { requestNotificationPermission } from '@/lib/notifications';
import { registerForPush } from '@/lib/push';
import { shareViewAsImage } from '@/lib/share';
import { useFlag } from '@/store/remote';
import { fonts, layout, makeStyles, motion, radius, spacing, useColors } from '@/theme';

const STATS: StatName[] = ['courage', 'curiosity', 'social', 'explorer'];

export default function SuccessScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ result: string; photo?: string }>();
  const result = JSON.parse(params.result ?? '{}') as CompletionResult;
  const shareEnabled = useFlag('share_cards');
  const invitesEnabled = useFlag('invites');
  const pushEnabled = useFlag('push_notifications');
  const cardRef = useRef<ViewInstance>(null);
  const [sharing, setSharing] = useState(false);

  // Short "you did it" vibration.
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, []);

  // After the first quest is a good moment to ask for push permission.
  useEffect(() => {
    if (!pushEnabled) return;
    requestNotificationPermission()
      .then((granted) => (granted ? registerForPush() : undefined))
      .catch(() => {});
  }, [pushEnabled]);

  const gains = STATS.filter((s) => (result.stat_gains?.[s] ?? 0) > 0);
  const close = () => router.dismissAll();
  const badges = result.achievements ?? [];
  const milestone = result.milestone ?? null;
  const boosted = (result.boost_multiplier ?? 1) > 1;

  const bonusLines: { key: string; icon: ReactNode; text: string }[] = [];
  if (boosted) {
    bonusLines.push({
      key: 'boost',
      icon: <Zap size={18} color={colors.accent} />,
      text: t('success.boost', { multiplier: formatNumber(result.boost_multiplier ?? 1, { maximumFractionDigits: 1 }) }),
    });
  }
  if (result.coop_xp) {
    bonusLines.push({
      key: 'coop',
      icon: <Handshake size={18} color={colors.accent} />,
      text: t('success.coop', {
        xp: result.coop_xp,
        names: (result.coop_partners ?? []).map((p) => p.display_name).join(', '),
      }),
    });
  }
  if (result.referral_xp) {
    bonusLines.push({ key: 'referral', icon: <Gift size={18} color={colors.accent} />, text: t('success.referral', { xp: result.referral_xp }) });
  }
  if (result.freeze_used) {
    bonusLines.push({ key: 'freeze', icon: <Snowflake size={18} color={colors.accent} />, text: t('success.freezeUsed') });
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
        t('share.questMessage', { quest: result.quest_title ?? '', code: result.invite_code ?? '' }),
      );
    } finally {
      setSharing(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Animated.View entering={motion.pop} style={styles.checkCircle}>
          <Check size={56} color={colors.onAccent} strokeWidth={2.5} />
        </Animated.View>

        <AppText variant="title" accessibilityRole="header" style={styles.center}>
          {t('success.title')}
        </AppText>

        <CountUp value={result.xp_awarded ?? 0} prefix="+" suffix=" XP" variant="display" style={styles.xp} />

        {result.level_up ? <Chip label={t('success.levelUp', { level: result.level })} tone="olive" /> : null}

        {bonusLines.length > 0 ? (
          <Card index={1} style={styles.card}>
            {bonusLines.map((b) => (
              <View key={b.key} style={styles.row}>
                {b.icon}
                <AppText variant="body" style={styles.flex}>
                  {b.text}
                </AppText>
              </View>
            ))}
          </Card>
        ) : null}

        <Card index={2} style={styles.card}>
          <View style={styles.row}>
            <Flame size={24} color={colors.warm} />
            <CountUp
              value={result.streak ?? 0}
              from={Math.max(0, (result.streak ?? 0) - 1)}
              variant="title"
              style={styles.number}
            />
            <AppText variant="bodyStrong">{t('success.streakDays', { count: result.streak ?? 0 })}</AppText>
          </View>
          {milestone ? (
            <AppText variant="bodyStrong" style={styles.olive}>
              {milestone.freezes > 0
                ? t('success.milestoneFreezes', { days: milestone.days, xp: milestone.xp, count: milestone.freezes })
                : t('success.milestone', { days: milestone.days, xp: milestone.xp })}
            </AppText>
          ) : null}
          {result.location_verified ? <AppText variant="secondary">{t('success.locationVerified')}</AppText> : null}
        </Card>

        {badges.length > 0 ? (
          <Card index={3} style={styles.card}>
            <AppText variant="heading">{t('success.badgesTitle', { count: badges.length })}</AppText>
            {badges.map((b) => (
              <View key={b.id} style={styles.row}>
                <View style={styles.badgeCircle}>
                  <BadgeIcon name={b.icon} size={22} color={colors.onAccent} />
                </View>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{b.title}</AppText>
                  <AppText variant="secondary">{b.description}</AppText>
                </View>
                {b.reward_xp > 0 ? <Chip label={`+${b.reward_xp} XP`} tone="outline" /> : null}
              </View>
            ))}
          </Card>
        ) : null}

        {gains.length > 0 ? (
          <Card index={4} style={styles.card}>
            <AppText variant="heading">{t('success.statsTitle')}</AppText>
            <View style={styles.chips}>
              {gains.map((s) => (
                <Chip key={s} label={`${t(`stats.${s}`)} +${result.stat_gains[s]}`} tone="clay" />
              ))}
            </View>
          </Card>
        ) : null}

        {shareEnabled ? (
          <View style={styles.shareSection}>
            <AppText variant="heading" style={styles.center}>
              {t('share.title')}
            </AppText>
            <ShareCard
              ref={cardRef}
              photoUri={params.photo}
              questTitle={result.quest_title ?? t('success.title')}
              streak={result.streak ?? 0}
              xp={result.xp_awarded ?? 0}
              inviteCode={invitesEnabled ? result.invite_code : null}
              headline={shareHeadline}
            />
            <Button
              title={t('share.button')}
              variant="secondary"
              icon={<Share2 size={18} color={colors.text} />}
              onPress={onShare}
              loading={sharing}
              style={styles.card}
            />
          </View>
        ) : null}

        <Card index={5} dark style={styles.card}>
          <View style={styles.row}>
            <Swords size={22} color={colors.onDeep} />
            <AppText variant="bodyStrong" style={styles.light}>
              {t('success.duelTitle')}
            </AppText>
          </View>
          <AppText variant="body" style={styles.lightSoft}>
            {t('success.duelText')}
          </AppText>
          <Button
            title={t('success.duelButton')}
            variant="light"
            onPress={() => {
              router.dismissAll();
              router.navigate('/friends');
            }}
          />
        </Card>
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
    alignItems: 'center',
    gap: spacing.lg,
  },
  checkCircle: {
    marginTop: spacing.xxxl,
    width: 112,
    height: 112,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  xp: { color: colors.accent },
  olive: { color: colors.accent },
  card: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  number: { fontFamily: fonts.headingBold },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  badgeCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareSection: { alignSelf: 'stretch', gap: spacing.md },
  light: { color: colors.onDeep },
  lightSoft: { color: colors.tint },
  footer: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.lg },
}));
