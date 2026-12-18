import { Check, MapPin, Zap } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Quest } from '@/api/types';
import { useMyProfile } from '@/hooks/queries';
import { formatDate } from '@/i18n/format';
import { makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { CityPrint } from './CityPrint';

type Props = {
  quest: Quest;
  variant: 'main' | 'easy' | 'boss';
  done?: boolean;
  disabled?: boolean;
  onStart: () => void;
  index?: number;
  day?: string;
};

// "5 Minuten · 120 XP" with the boost next to the reward it changes.
function QuestFacts({ quest }: { quest: Quest }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const boosted = (quest.boost_multiplier ?? 1) > 1 && !!quest.boosted_xp;
  return (
    <View style={styles.facts}>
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

function Where({ quest }: { quest: Quest }) {
  const colors = useColors();
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <View style={styles.where}>
      <MapPin size={14} color={colors.muted} />
      <AppText variant="secondary" style={styles.flex}>
        {quest.district_name ?? (quest.latitude ? t('quest.fixedPlace') : t('quest.anywhere'))}
      </AppText>
    </View>
  );
}

export function QuestCard({ quest, variant, done = false, disabled = false, onStart, index = 0, day }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();

  const city = useMyProfile().data?.city_id ?? 'vienna';
  if (variant === 'main') {
    return (
      <Card index={index} style={styles.main}>
        <View style={styles.print}>
          <CityPrint city={city} />
          <View style={styles.imprint}>
            <AppText variant="bodyStrong" style={styles.ink}>{t(`cities.${city}`)}</AppText>
            {day ? <AppText variant="secondary" style={styles.ink}>{formatDate(new Date(day), { weekday: 'short', day: 'numeric', month: 'long' })}</AppText> : null}
          </View>
        </View>
        <View style={styles.mainTop}>
          <AppText variant="label" style={styles.eyebrow}>
            {quest.featured ? t('quest.featured') : t('today.questOfTheDay')}
          </AppText>
          <AppText variant="bodyStrong" style={styles.eyebrow}>+{quest.boosted_xp ?? quest.xp} XP</AppText>
        </View>
        <AppText variant="title" style={styles.headline} accessibilityRole="header">
          {quest.title}
        </AppText>
        <AppText variant="body">{quest.description}</AppText>
        <View style={styles.facts}>
          <Where quest={quest} />
          {quest.duration_minutes ? <AppText variant="secondary">{t('quest.minutes', { count: quest.duration_minutes })}</AppText> : null}
        </View>
        {done ? (
          <View style={styles.doneRow}>
            <Check size={18} color={colors.accent} strokeWidth={2.5} />
            <AppText variant="bodyStrong" style={styles.doneText}>
              {t('today.done')}
            </AppText>
          </View>
        ) : (
          <Button title={t('today.startQuest')} disabled={disabled} onPress={onStart} accessibilityHint={quest.title} />
        )}
      </Card>
    );
  }

  // Easy alternative and weekly boss: flat rows under a hairline, not another card.
  return (
    <View style={styles.row} accessible={false}>
      <AppText variant="label" style={styles.eyebrow}>
        {variant === 'easy' ? t('today.easyAlternative') : t('today.bossTitle')}
      </AppText>
      <AppText variant="heading">{quest.title}</AppText>
      {variant === 'boss' ? <AppText variant="secondary">{quest.description}</AppText> : null}
      <QuestFacts quest={quest} />
      {done ? (
        <View style={styles.doneRow}>
          <Check size={18} color={colors.accent} strokeWidth={2.5} />
          <AppText variant="bodyStrong" style={styles.doneText}>
            {t('today.done')}
          </AppText>
        </View>
      ) : (
        <Button title={t('today.startThisQuest')} variant="secondary" disabled={disabled} onPress={onStart} accessibilityHint={quest.title} />
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  print: { marginHorizontal: -spacing.xl, marginTop: -spacing.xl, backgroundColor: colors.accentDeep },
  imprint: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  ink: { color: colors.onDeep },
  headline: { fontSize: 32, lineHeight: 36, letterSpacing: -0.8 },
  main: {
    overflow: 'hidden',
    borderWidth: 0,
    gap: spacing.md,
    padding: spacing.xl,
  },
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
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  where: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  flex: { flex: 1 },
  doneRow: {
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
