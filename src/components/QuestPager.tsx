import { ArrowUpRight, Check, MapPin } from 'lucide-react-native';
import { useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { ChoiceCard } from '@/api/choices';
import { feedback } from '@/lib/haptics';
import { cardColors, posterText } from '@/lib/tierColors';
import { guideRef } from '@/store/guide';
import { layout, makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { FriendsStack } from './FriendsToday';
import { RevealMark } from './marks';
import { PosterFact, usePosterStyles } from './Poster';

type Props = {
  cards: ChoiceCard[];
  city: string;
  day: string;
  note: string | null; // why there is a quest for home today
  onStart: (questId: string) => void;
  onDecline: () => void;
  declining: boolean;
  full: boolean; // both quests of today are done
};

const GAP = spacing.sm;
const PEEK = 20; // how much of the next card is there to see

// One quest at a time. Swipe sideways for the next one, the dots say how many there are.
export function QuestPager({ cards, city, day, note, onStart, onDecline, declining, full }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState(0);
  const many = cards.length > 1;
  const card = width - (many ? PEEK : 0);
  const step = card + GAP;

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const next = Math.max(0, Math.min(cards.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
    if (next === at) return;
    setAt(next);
    feedback('tick');
  }

  return (
    <View style={styles.pager} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <ScrollView
          horizontal scrollEnabled={many} nestedScrollEnabled showsHorizontalScrollIndicator={false}
          snapToInterval={step} snapToAlignment="start" decelerationRate="fast" disableIntervalMomentum
          onScroll={onScroll} scrollEventThrottle={16}
          style={styles.scroll} contentContainerStyle={styles.row}>
          {cards.map((c, i) => (
            <Card key={c.quest.id} card={c} first={i === 0} width={card} city={city} day={day} full={full}
              note={c.kind === 'home' ? note : null} declining={declining} onStart={onStart} onDecline={onDecline} />
          ))}
        </ScrollView>
      ) : null}
      {many ? (
        <View ref={guideRef('others')} collapsable={false} style={styles.dots} accessible accessibilityLabel={t('choice.position', { at: at + 1, count: cards.length })}>
          {cards.map((c, i) => <View key={c.quest.id} style={[styles.dot, i === at && styles.dotOn]} />)}
        </View>
      ) : null}
    </View>
  );
}

type CardProps = Omit<Props, 'cards'> & { card: ChoiceCard; first: boolean; width: number };

function Card({ card: { kind, quest, done }, first, width, city, day, note, full, onStart, onDecline, declining }: CardProps) {
  const styles = useStyles();
  const poster = usePosterStyles();
  const { t } = useTranslation();
  const color = cardColors[kind];
  const place = quest.indoor ? t('choice.atHome') : quest.place ?? quest.district_name ?? t('quest.anywhere');
  return (
    <View style={[styles.card, { width, backgroundColor: color }]}>
      <View style={styles.mark} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <RevealMark size={240} color={posterText.strong} simple={false} />
      </View>
      <View style={styles.texts}>
        <View ref={first ? guideRef('quest') : undefined} collapsable={false} style={styles.texts}>
          <AppText variant="label" style={poster.soft}>{t(`choice.kind.${kind}`, { city })}</AppText>
          <AppText style={poster.headline} accessibilityRole="header">{quest.title}</AppText>
          <AppText variant="body" style={poster.description}>{quest.description}</AppText>
        </View>
        <View style={poster.facts}>
          <PosterFact icon={<MapPin size={13} color={posterText.soft} />} text={place} />
          {quest.duration_minutes ? <PosterFact text={t('quest.minutes', { count: quest.duration_minutes })} /> : null}
        </View>
        {note ? <AppText variant="secondary" style={poster.soft}>{note}</AppText> : null}
        {kind === 'city' ? <FriendsStack day={day} /> : null}
      </View>
      {done ? (
        <View style={styles.done}>
          <Check size={18} color={posterText.strong} strokeWidth={2.5} />
          <AppText variant="bodyStrong" style={styles.strong}>{t('today.done')}</AppText>
        </View>
      ) : full ? null : (
        <View>
          <View ref={first ? guideRef('start') : undefined} collapsable={false}>
            <Button variant="light" cue="start" title={t('choice.start')} icon={<ArrowUpRight size={20} color={color} />} onPress={() => onStart(quest.id)} />
          </View>
          {kind === 'friends' ? (
            <Button variant="ghostLight" title={t('choice.decline')} loading={declining} onPress={onDecline} style={styles.decline} />
          ) : null}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  pager: { flexGrow: 1, gap: spacing.md },
  // Runs to the edges of the screen, so that a card does not end in the middle of nowhere.
  scroll: { flexGrow: 1, marginHorizontal: -layout.screenPadding },
  row: { flexGrow: 1, gap: GAP, paddingHorizontal: layout.screenPadding },
  card: { minHeight: 300, borderRadius: radius.poster, padding: spacing.xl, gap: spacing.lg, justifyContent: 'space-between', overflow: 'hidden' },
  mark: { position: 'absolute', right: -64, bottom: 72, opacity: 0.08 },
  texts: { gap: spacing.md },
  strong: { color: posterText.strong },
  done: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: 54 },
  decline: { marginTop: spacing.xs, marginBottom: -spacing.sm },
  dots: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 7, minHeight: 20, paddingHorizontal: spacing.sm },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.line },
  dotOn: { width: 18, backgroundColor: colors.text },
}));
