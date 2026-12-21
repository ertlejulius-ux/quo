import { usePersonal } from '@/store/style';
import { ArrowUpRight, Check, ChevronRight, MapPin, Zap } from 'lucide-react-native';
import { useWindowDimensions, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import { feedback } from '@/lib/haptics';
import { posterText, tierColors } from '@/lib/tierColors';
import { FriendsStack } from './FriendsToday';
import { PosterChip, PosterFact, PosterFrame, posterMinHeight, usePosterStyles } from './Poster';
import { WeekBar } from './WeekBar';
import type { Quest, WeekDay } from '@/api/types';
import { useMyProfile } from '@/hooks/queries';
import { formatDate } from '@/i18n/format';
import { makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';


type Props = {
  quest: Quest;
  variant: 'main' | 'easy' | 'boss';
  done?: boolean;
  disabled?: boolean;
  onStart: () => void;
  index?: number;
  day?: string;
  week?: WeekDay[];
};

// "5 Minuten · 120 XP" with the boost next to the reward it changes.
function QuestFacts({ quest }: { quest: Quest }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const boosted = (quest.boost_multiplier ?? 1) > 1 && !!quest.boosted_xp;
  return (
    <View style={styles.rowFacts}>
      <AppText variant="secondary">
        {[
          t(`tiers.${quest.tier}`),
          quest.duration_minutes ? t('quest.minutes', { count: quest.duration_minutes }) : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </AppText>
      <View style={styles.xp}>
        {boosted ? <Zap size={14} color={colors.warm} strokeWidth={2.2} /> : null}
        <AppText variant="secondary" style={styles.xpText} accessibilityLabel={boosted ? t('quest.xpBoostedA11y', { xp: quest.boosted_xp, base: quest.xp }) : undefined}>
          {boosted ? t('quest.xpBoosted', { xp: quest.boosted_xp }) : t('quest.xp', { xp: quest.xp })}
        </AppText>
      </View>
    </View>
  );
}

export function QuestCard({ quest, variant, done = false, disabled = false, onStart, day, week }: Props) {
  const styles = useStyles();
  const poster = usePosterStyles();
  const colors = useColors();
  const { t } = useTranslation();

  const showWeek = usePersonal('week');
  const { height } = useWindowDimensions();
  const city = useMyProfile().data?.city_id ?? 'vienna';
  if (variant === 'main') {
    const boosted = (quest.boost_multiplier ?? 1) > 1 && !!quest.boosted_xp;
    const place = quest.district_name ?? (quest.latitude != null ? t('quest.fixedPlace') : t('quest.anywhere'));
    const facts = [
      { key: 'place', text: place, icon: <MapPin size={13} color={posterText.soft} /> },
      quest.duration_minutes ? { key: 'time', text: t('quest.minutes', { count: quest.duration_minutes }) } : null,
      { key: 'xp', text: boosted ? t('quest.xpBoosted', { xp: quest.boosted_xp }) : t('quest.xp', { xp: quest.xp }), icon: boosted ? <Zap size={13} color={posterText.strong} /> : null },
      quest.latitude != null ? { key: 'check', text: t('quest.checkLocation') } : null,
      quest.done_count ? { key: 'done', text: t('quest.doneCount', { count: quest.done_count }) } : null,
    ].filter(Boolean) as { key: string; text: string; icon?: React.ReactNode }[];
    return (
      <View style={styles.main}>
        {showWeek && day && week?.length ? <WeekBar week={week} today={day} /> : null}
        <PosterFrame color={tierColors[quest.tier]} minHeight={posterMinHeight(height)}>
          <View style={styles.posterText}>
            <View style={poster.top}>
              <PosterChip label={t(`tiers.${quest.tier}`)} />
              <AppText variant="label" style={styles.eyebrowOnDeep} numberOfLines={1}>
                {t(`cities.${city}`)}
                {day ? '  ·  ' + formatDate(new Date(day + 'T12:00:00Z'), { day: 'numeric', month: 'long' }) : ''}
                {quest.featured ? '  ·  ' + t('quest.featured') : ''}
              </AppText>
            </View>
            <AppText style={[poster.headline, styles.lower]} accessibilityRole="header">
              {quest.title}
            </AppText>
            <AppText variant="body" style={poster.description}>{quest.description}</AppText>
            <View style={poster.facts}>
              {facts.map((fact) => <PosterFact key={fact.key} icon={fact.icon} text={fact.text} />)}
            </View>
          </View>
          <View style={styles.bottom}>
            {day ? <FriendsStack day={day} /> : null}
            {done ? (
              <View style={styles.doneRow}>
                <Check size={18} color={posterText.strong} strokeWidth={2.5} />
                <AppText variant="bodyStrong" style={styles.doneText}>
                  {t('today.done')}
                </AppText>
              </View>
            ) : (
              <Button variant="light" cue="start" icon={<ArrowUpRight size={20} color={tierColors[quest.tier]} />} title={t('today.startQuest').toLowerCase()} disabled={disabled} onPress={onStart} accessibilityHint={quest.title} />
            )}
          </View>
        </PosterFrame>
      </View>
    );
  }

  // Easy alternative and weekly boss: flat rows under a hairline, not another card.
  return (
    <Pressable
      disabled={disabled || done}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || done }}
      accessibilityHint={t('today.startThisQuest')}
      onPress={() => { feedback('start'); onStart(); }}
      style={({ pressed }) => [styles.row, (pressed || (disabled && !done)) && { opacity: 0.55 }]}
    >
      <View style={styles.mainTop}>
        <AppText variant="label" style={styles.eyebrow}>
          {variant === 'easy' ? t('today.easyAlternative') : t('today.bossTitle')}
        </AppText>
        {done ? <AppText variant="bodyStrong">{t('today.done')} ✓</AppText> : <ChevronRight size={18} color={colors.text} />}
      </View>
      <AppText variant="heading">{quest.title}</AppText>
      <AppText variant="secondary">{quest.description}</AppText>
      <QuestFacts quest={quest} />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  main: { flex: 1, gap: spacing.md },
  posterText: { gap: spacing.md },
  lower: { textTransform: 'lowercase' },
  eyebrowOnDeep: { flexShrink: 1, color: posterText.soft, textTransform: 'lowercase' },
  bottom: { gap: spacing.md },
  mainTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrow: {
    color: colors.accent,
    flexShrink: 1,
  },
  rowFacts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  xp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  xpText: {
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
  doneRow: {
    justifyContent: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 54,
  },
  doneText: {
    color: posterText.strong,
  },
  row: {
    gap: spacing.sm,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
}));
