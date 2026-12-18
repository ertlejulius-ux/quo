import { Clock, MapPin, Sparkles, Users, Zap } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Quest } from '@/api/types';
import { spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { Chip } from './Chip';

type Props = {
  quest: Quest;
  variant: 'main' | 'easy' | 'boss';
  done?: boolean;
  disabled?: boolean;
  onStart: () => void;
  index?: number;
};

export function QuestCard({ quest, variant, done = false, disabled = false, onStart, index = 0 }: Props) {
  const colors = useColors();
  const { t } = useTranslation();
  const isMain = variant === 'main';
  const boosted = (quest.boost_multiplier ?? 1) > 1 && !!quest.boosted_xp;

  return (
    <Card index={index} dashed={variant === 'easy'}>
      <View style={styles.chips}>
        <Chip label={t(`tiers.${quest.tier}`)} tone={variant === 'boss' ? 'olive' : 'clay'} />
        {boosted ? (
          <Chip
            label={t('quest.xpBoosted', { xp: quest.boosted_xp })}
            tone="olive"
            icon={<Zap size={12} color={colors.onAccent} />}
          />
        ) : (
          <Chip label={t('quest.xp', { xp: quest.xp })} tone="outline" />
        )}
        {variant === 'easy' ? <Chip label={t('today.easyAlternative')} tone="outline" /> : null}
        {quest.featured ? (
          <Chip label={t('quest.featured')} tone="outline" icon={<Sparkles size={12} color={colors.text} />} />
        ) : null}
      </View>

      <AppText variant={isMain ? 'title' : 'heading'}>{quest.title}</AppText>
      {isMain || variant === 'boss' ? (
        <AppText variant="secondary">{quest.description}</AppText>
      ) : null}

      <View style={styles.meta}>
        {quest.duration_minutes ? (
          <View style={styles.metaItem}>
            <Clock size={16} color={colors.muted} />
            <AppText variant="secondary">{t('quest.minutes', { count: quest.duration_minutes })}</AppText>
          </View>
        ) : null}
        {quest.done_count ? (
          <View style={styles.metaItem}>
            <Users size={16} color={colors.muted} />
            <AppText variant="secondary">{t('quest.doneCount', { count: quest.done_count })}</AppText>
          </View>
        ) : null}
        <View style={styles.metaItem}>
          <MapPin size={16} color={colors.muted} />
          <AppText variant="secondary">
            {quest.district_name ?? (quest.latitude ? t('quest.fixedPlace') : t('quest.anywhere'))}
          </AppText>
        </View>
      </View>

      {done ? (
        <Chip label={t('today.done')} tone="olive" />
      ) : (
        <Button
          title={isMain ? t('today.startQuest') : t('today.startThisQuest')}
          variant={isMain ? 'primary' : 'secondary'}
          disabled={disabled}
          onPress={onStart}
          accessibilityHint={quest.title}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
