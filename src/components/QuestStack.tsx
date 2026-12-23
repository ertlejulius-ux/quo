import { ArrowUpRight, Check, MapPin } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { Easing, FadeIn, LinearTransition } from 'react-native-reanimated';

import type { CardKind, ChoiceCard } from '@/api/choices';
import { feedback } from '@/lib/haptics';
import { guideRef } from '@/store/guide';
import { cardColors, posterText } from '@/lib/tierColors';
import { makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { FriendsStack } from './FriendsToday';
import { PosterFact, usePosterStyles } from './Poster';
import { Pressable } from './Pressable';

type Props = {
  cards: ChoiceCard[];
  selected: string;
  city: string;
  day: string;
  onSelect: (questId: string) => void;
  onStart: (questId: string) => void;
  onDecline: () => void;
  declining: boolean;
  full: boolean; // both quests of today are done
};

const move = LinearTransition.duration(280).easing(Easing.out(Easing.cubic));

// All quests of today at once: one is open, the others are a line. Tap a line to open it.
export function QuestStack({ cards, selected, city, day, onSelect, onStart, onDecline, declining, full }: Props) {
  const styles = useStyles();
  const poster = usePosterStyles();
  const { t } = useTranslation();
  const label = (kind: CardKind) => t(`choice.kind.${kind}`, { city });

  return (
    <View style={styles.stack}>
      {cards.map(({ kind, quest, done }) => {
        const open = quest.id === selected;
        const color = cardColors[kind];
        if (!open) {
          return (
            <Animated.View key={quest.id} ref={guideRef('others', quest.id)} layout={move} style={[styles.card, { backgroundColor: color }]}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: false }}
                accessibilityLabel={[label(kind), quest.title, done ? t('today.done') : null].filter(Boolean).join(', ')}
                onPress={() => { feedback('tick'); onSelect(quest.id); }} style={styles.line}>
                <View style={styles.lineText}>
                  <AppText variant="label" style={poster.soft} numberOfLines={1}>{label(kind)}</AppText>
                  <AppText variant="bodyStrong" style={styles.strong} numberOfLines={1}>{quest.title}</AppText>
                </View>
                {done ? <Check size={20} color={posterText.strong} strokeWidth={2.5} /> : null}
              </Pressable>
            </Animated.View>
          );
        }
        const place = quest.indoor ? t('choice.atHome') : quest.place ?? quest.district_name ?? t('quest.anywhere');
        return (
          <Animated.View key={quest.id} layout={move} style={[styles.card, styles.open, { backgroundColor: color }]}>
            <Animated.View entering={FadeIn.duration(220).delay(80)} style={styles.content}>
              <View style={styles.texts}>
                <View ref={guideRef('quest')} collapsable={false} style={styles.texts}>
                  <AppText variant="label" style={poster.soft}>{label(kind)}</AppText>
                  <AppText style={[poster.headline, styles.headline]} accessibilityRole="header">{quest.title}</AppText>
                  <AppText variant="body" style={poster.description}>{quest.description}</AppText>
                </View>
                <View style={poster.facts}>
                  <PosterFact icon={<MapPin size={13} color={posterText.soft} />} text={place} />
                  {quest.duration_minutes ? <PosterFact text={t('quest.minutes', { count: quest.duration_minutes })} /> : null}
                </View>
                {kind === 'city' ? <FriendsStack day={day} /> : null}
              </View>
              {done ? (
                <View style={styles.done}>
                  <Check size={18} color={posterText.strong} strokeWidth={2.5} />
                  <AppText variant="bodyStrong" style={styles.strong}>{t('today.done')}</AppText>
                </View>
              ) : full ? null : (
                <View>
                  <View ref={guideRef('start')} collapsable={false}>
                  <Button variant="light" cue="start" title={t('choice.start')} icon={<ArrowUpRight size={20} color={color} />}
                    onPress={() => onStart(quest.id)} />
                  </View>
                  {kind === 'friends' ? (
                    <Button variant="ghostLight" title={t('choice.decline')} loading={declining} onPress={onDecline} style={styles.decline} />
                  ) : null}
                </View>
              )}
            </Animated.View>
          </Animated.View>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  stack: { flexGrow: 1, gap: spacing.sm },
  card: { borderRadius: radius.card, overflow: 'hidden' },
  open: { flexGrow: 1, borderRadius: radius.poster, minHeight: 250 },
  line: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm },
  lineText: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'space-between', padding: spacing.xl, gap: spacing.lg },
  texts: { gap: spacing.md },
  headline: { fontSize: 30, lineHeight: 34 },
  strong: { color: posterText.strong },
  done: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: 54 },
  decline: { marginTop: spacing.xs, marginBottom: -spacing.sm },
}));
