import { usePersonal } from '@/store/style';
import { ArrowUpRight, Check, ChevronRight, MapPin, Zap } from 'lucide-react-native';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { feedback } from '@/lib/haptics';
import { WeekLine } from './WeekLine';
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
function QuestFacts({ quest, centered }: { quest: Quest; centered?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const boosted = (quest.boost_multiplier ?? 1) > 1 && !!quest.boosted_xp;
  return (
    <View style={[styles.facts, centered && styles.centerFacts]}>
      <AppText variant="secondary">
        {[
          !centered && t(`tiers.${quest.tier}`),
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

function Where({ quest }: { quest: Quest }) {
  const colors = useColors();
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <View style={styles.where}>
      <MapPin size={14} color={colors.muted} />
      <AppText variant="secondary" style={styles.flex}>
        {quest.district_name ?? (quest.latitude != null ? t('quest.fixedPlace') : t('quest.anywhere'))}
      </AppText>
    </View>
  );
}

export function QuestCard({ quest, variant, done = false, disabled = false, onStart, day, week }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();

  const showWeek = usePersonal('week');
  const { height } = useWindowDimensions();
  const city = useMyProfile().data?.city_id ?? 'vienna';
  if (variant === 'main') {
    return (
      <View style={[styles.main, { minHeight: Math.max(300, Math.min(620, height - 343)) }]}>
        {showWeek && day && week?.length ? <WeekLine compact week={week} today={day} /> : null}
        <View style={styles.center}>
          <AppText variant="secondary" style={styles.date}>
            {t(`cities.${city}`)}
            {day ? '  ·  ' + formatDate(new Date(day + 'T12:00:00Z'), { day: 'numeric', month: 'long' }) : ''}
            {quest.featured ? '  ·  ' + t('quest.featured') : ''}
          </AppText>
          <AppText style={styles.headline} variant="display" accessibilityRole="header">
            {quest.title}
          </AppText>
          <AppText variant="body" style={styles.description}>{quest.description}</AppText>
          <View style={styles.meta}>
            <Where quest={quest} />
            <QuestFacts quest={quest} centered />
          </View>
        </View>
        {done ? (
          <View style={styles.doneRow}>
            <Check size={18} color={colors.accent} strokeWidth={2.5} />
            <AppText variant="bodyStrong" style={styles.doneText}>
              {t('today.done')}
            </AppText>
          </View>
        ) : (
          <Button cue="start" icon={<ArrowUpRight size={20} color={colors.onDeep} />} title={t('today.startQuest').toLowerCase()} disabled={disabled} onPress={onStart} accessibilityHint={quest.title} />
        )}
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
  center: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  date: { textAlign: 'center', textTransform: 'lowercase', color: colors.accent },
  headline: { textAlign: 'center', textTransform: 'lowercase', fontSize: 31, lineHeight: 35, letterSpacing: -1, maxWidth: 350 },
  description: { textAlign: 'center', color: colors.muted, fontSize: 16, lineHeight: 23, maxWidth: 320 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  centerFacts: { justifyContent: 'center', gap: spacing.md },
  main: { gap: spacing.md, paddingVertical: spacing.sm },
  mainTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrow: {
    color: colors.accent,
    flexShrink: 1,
  },
  facts: {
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
  where: {
    justifyContent: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  flex: { flexShrink: 1, textAlign: 'center' },
  doneRow: {
    justifyContent: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 54,
  },
  doneText: {
    color: colors.accent,
  },
  row: {
    gap: spacing.sm,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
}));
