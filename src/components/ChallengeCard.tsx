import { Users } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Challenge } from '@/api/types';
import { formatDate, formatNumber } from '@/i18n/format';
import { spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { Chip } from './Chip';
import { ProgressBar } from './ProgressBar';

type Props = {
  challenge: Challenge;
  index?: number;
  busy?: boolean;
  onClaim: () => void;
};

// A goal for the whole city, e.g. "Vienna: 1,000 quests this week".
export function ChallengeCard({ challenge: c, index = 0, busy, onClaim }: Props) {
  const colors = useColors();
  const { t } = useTranslation();
  const reached = c.progress >= c.target;
  const canClaim = reached && c.my_count > 0 && !c.claimed && c.reward_xp > 0;
  return (
    <Card index={index}>
      <View style={styles.row}>
        <Users size={20} color={colors.accent} />
        <AppText variant="label" style={styles.flex}>
          {c.city_id ? t(`cities.${c.city_id}`) : t('challenges.everyone')}
          {' · '}
          {c.ended
            ? t('challenges.ended')
            : t('challenges.until', { date: formatDate(new Date(c.ends_at), { weekday: 'short', day: 'numeric', month: 'short' }) })}
        </AppText>
        {c.reward_xp > 0 ? <Chip label={t('quest.xp', { xp: c.reward_xp })} tone="outline" /> : null}
      </View>
      <AppText variant="heading">{c.title}</AppText>
      {c.description ? <AppText variant="secondary">{c.description}</AppText> : null}
      <ProgressBar
        value={c.progress / Math.max(1, c.target)}
        accessibilityLabel={t('challenges.progressA11y', { progress: c.progress, target: c.target })}
      />
      <View style={styles.between}>
        <AppText variant="bodyStrong">
          {formatNumber(c.progress)} / {formatNumber(c.target)}
        </AppText>
        <AppText variant="secondary">{t('challenges.mine', { count: c.my_count })}</AppText>
      </View>
      {canClaim ? (
        <Button title={t('challenges.claim', { xp: c.reward_xp })} onPress={onClaim} loading={busy} />
      ) : c.claimed ? (
        <Chip label={t('challenges.claimed')} tone="olive" />
      ) : reached && c.my_count === 0 ? (
        <AppText variant="secondary">{t('challenges.notJoined')}</AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
});
