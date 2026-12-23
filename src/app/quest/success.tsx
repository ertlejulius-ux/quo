import { useLocalSearchParams } from 'expo-router';
import { MapPin, Share2 } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ScrollView, Switch, View, type ViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import type { VisitResult } from '@/api/choices';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { QuestStamp } from '@/components/QuestStamp';
import { ReminderOffer } from '@/components/ReminderOffer';
import { ShareCard } from '@/components/ShareCard';
import { Sheet } from '@/components/Sheet';
import { WeekRing } from '@/components/WeekRing';
import { useLock } from '@/hooks/useLock';
import { formatDate } from '@/i18n/format';
import { untilWords } from '@/lib/lock/words';
import { closeAll } from '@/lib/nav';
import { shareViewAsImage } from '@/lib/share';
import { useOutbox } from '@/store/outbox';
import { useFlag } from '@/store/remote';
import { useSettingsStore } from '@/store/settings';
import { layout, makeStyles, spacing, useColors } from '@/theme';

export default function SuccessScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string; result: string; photo?: string }>();
  const local = useMemo(() => JSON.parse(params.result ?? '{}') as Partial<VisitResult>, [params.result]);
  // The server's answer adds the place on the map as soon as the photos have arrived.
  const answer = useOutbox((s) => (params.id ? s.results[params.id] : undefined));
  const stuck = useOutbox((s) => s.waiting.some((w) => w.id === params.id && w.tries > 0 && !w.sent));
  const result = answer ?? local;
  const shareEnabled = useFlag('share_cards');
  const lock = useLock();
  const locked = lock.on && lock.status !== 'lost';
  const invitesEnabled = useFlag('invites');
  const cardRef = useRef<ViewInstance>(null);
  const [sharing, setSharing] = useState(false);
  const [open, setOpen] = useState(false);
  const [withPhoto, setWithPhoto] = useState(false);

  const [short] = useState(() => useSettingsStore.getState().stamps >= 5);
  useEffect(() => { useSettingsStore.setState((s) => ({ stamps: s.stamps + 1 })); }, []);

  const minutes = result.time?.minutes ?? 0;
  const city = result.city_id ? t(`cities.${result.city_id}`) : '';
  const headline = minutes ? t('time.minutes', { count: minutes }) : t('success.title');
  const text = !minutes ? result.title
    : result.time?.source === 'event'
      ? t('time.fromEvent', { time: formatDate(new Date(result.time.starts_at), { hour: '2-digit', minute: '2-digit' }) })
      : lock.status === 'shut' && lock.until ? t(lock.complete ? 'lock.complete.quest' : new Date(lock.until).toDateString() === new Date().toDateString() ? 'lock.hours.quest' : 'lock.hours.questLate', { time: untilWords(lock.until) })
      : t(locked ? 'time.appsOpen' : 'time.untilMidnight');

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${t('success.title')}. ${headline}. ${text ?? ''}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onShare() {
    setSharing(true);
    try {
      await shareViewAsImage(cardRef, t('share.resultMessage', { quest: result.title ?? '', code: result.invite_code ?? '' }));
    } finally {
      setSharing(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.lead}>
          <QuestStamp short={short} />
          {minutes ? <AppText variant="label">{t('success.title')}</AppText> : null}
          <AppText variant="display" accessibilityRole="header" style={styles.big}>{headline}</AppText>
          {text ? <AppText variant="body" style={styles.centered}>{text}</AppText> : null}
          {stuck ? <AppText variant="secondary" style={styles.centered} accessibilityLiveRegion="polite">{t('outbox.later')}</AppText> : null}
        </View>

        <View style={styles.facts}>
          {result.week ? (
            <View style={styles.fact}>
              <WeekRing goal={result.week.goal} done={result.week.done} size={44} />
              <AppText variant="bodyStrong" style={styles.flex}>{t('ring.progress', { done: result.week.done, count: result.week.goal })}</AppText>
            </View>
          ) : null}
          {result.on_map && result.places ? (
            <View style={styles.fact}>
              <View style={styles.icon}><MapPin size={24} color={colors.accent} /></View>
              <AppText variant="bodyStrong" style={styles.flex}>{t('success.places', { count: result.places, city })}</AppText>
            </View>
          ) : null}
        </View>
        <ReminderOffer />
      </ScrollView>
      <View style={styles.footer}>
        <Button title={t('common.done')} onPress={closeAll} />
        {shareEnabled && answer ? <Button title={t('share.title')} variant="ghost" icon={<Share2 size={18} color={colors.text} />} onPress={() => setOpen(true)} /> : null}
      </View>

      <Sheet visible={open} title={t('share.title')} onClose={() => setOpen(false)}>
        <ScrollView contentContainerStyle={styles.share}>
          <ShareCard ref={cardRef} title={result.title ?? ''} city={city} inviteCode={invitesEnabled ? result.invite_code : null}
            photoUri={withPhoto ? params.photo : null} />
          {params.photo ? (
            <View style={styles.fact}>
              <AppText variant="body" style={styles.flex}>{t('share.withPhoto')}</AppText>
              <Switch value={withPhoto} onValueChange={setWithPhoto} accessibilityLabel={t('share.withPhoto')}
                trackColor={{ true: colors.accent, false: colors.line }} thumbColor={colors.surface} />
            </View>
          ) : null}
          <Button title={t('share.button')} onPress={onShare} loading={sharing} />
        </ScrollView>
      </Sheet>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: {
    width: '100%', maxWidth: 480, alignSelf: 'center', flexGrow: 1, justifyContent: 'center',
    padding: layout.screenPadding, gap: spacing.xxl,
  },
  lead: { gap: spacing.sm, alignItems: 'center' },
  big: { fontSize: 44, lineHeight: 50, letterSpacing: -1.5, textAlign: 'center', fontVariant: ['tabular-nums'] },
  centered: { textAlign: 'center' },
  facts: { gap: spacing.lg },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  icon: { width: 44, alignItems: 'center' },
  flex: { flex: 1 },
  footer: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: layout.screenPadding, paddingVertical: spacing.md, gap: spacing.xs },
  share: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xxl, gap: spacing.xl },
}));
