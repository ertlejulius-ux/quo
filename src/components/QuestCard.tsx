import { usePersonal } from '@/store/style';
import { ArrowUpRight, Check, ChevronRight, MapPin, Zap } from 'lucide-react-native';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { feedback } from '@/lib/haptics';
import { RevealMark } from './marks';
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
  const colors = useColors();
  const { t } = useTranslation();

  const showWeek = usePersonal('week');
  const { height } = useWindowDimensions();
  const city = useMyProfile().data?.city_id ?? 'vienna';
  if (variant === 'main') {
    const facts = [
      quest.district_name ?? (quest.latitude != null ? t('quest.fixedPlace') : t('quest.anywhere')),
      quest.duration_minutes ? t('quest.minutes', { count: quest.duration_minutes }) : null,
      (quest.boost_multiplier ?? 1) > 1 && quest.boosted_xp ? t('quest.xpBoosted', { xp: quest.boosted_xp }) : t('quest.xp', { xp: quest.xp }),
    ].filter(Boolean) as string[];
    return (
      <View style={styles.main}>
        {showWeek && day && week?.length ? <WeekLine compact week={week} today={day} /> : null}
        <View style={[styles.poster, { minHeight: Math.max(340, Math.min(560, height - 380)) }]}>
          <View style={styles.mark} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <RevealMark size={260} color={colors.onDeep} simple={false} />
          </View>
          <View style={styles.posterText}>
            <AppText variant="label" style={styles.eyebrowOnDeep}>
              {t(`cities.${city}`)}
              {day ? '  ·  ' + formatDate(new Date(day + 'T12:00:00Z'), { day: 'numeric', month: 'long' }) : ''}
              {quest.featured ? '  ·  ' + t('quest.featured') : ''}
            </AppText>
            <AppText style={styles.headline} variant="display" accessibilityRole="header">
              {quest.title}
            </AppText>
            <AppText variant="body" style={styles.description}>{quest.description}</AppText>
            <View style={styles.facts}>
              {facts.map((fact, i) => (
                <View key={i} style={styles.fact}>
                  {i === 0 ? <MapPin size={13} color={colors.onDeepMuted} /> : null}
                  <AppText variant="label" style={styles.factText}>{fact}</AppText>
                </View>
              ))}
            </View>
          </View>
          {done ? (
            <View style={styles.doneRow}>
              <Check size={18} color={colors.onDeep} strokeWidth={2.5} />
              <AppText variant="bodyStrong" style={styles.doneText}>
                {t('today.done')}
              </AppText>
            </View>
          ) : (
            <Button variant="light" cue="start" icon={<ArrowUpRight size={20} color={colors.accentDeep} />} title={t('today.startQuest').toLowerCase()} disabled={disabled} onPress={onStart} accessibilityHint={quest.title} />
          )}
        </View>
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
  main: { gap: spacing.md, paddingVertical: spacing.sm },
  poster: {
    backgroundColor: colors.accentDeep,
    borderRadius: 28,
    padding: spacing.xl,
    gap: spacing.xl,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  mark: { position: 'absolute', top: -40, right: -56, opacity: 0.08 },
  posterText: { gap: spacing.md },
  eyebrowOnDeep: { color: colors.onDeepMuted, textTransform: 'lowercase' },
  headline: { color: colors.onDeep, textTransform: 'lowercase', fontSize: 38, lineHeight: 41, letterSpacing: -1.2 },
  description: { color: colors.onDeepMuted, fontSize: 16, lineHeight: 23 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.onDeep + '33',
  },
  factText: { color: colors.onDeepMuted },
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
    color: colors.onDeep,
  },
  row: {
    gap: spacing.sm,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
}));
