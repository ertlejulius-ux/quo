import { ArrowUpRight, Check, Dices, MapPin, PencilLine, Share2, UserPlus } from 'lucide-react-native';
import { type ReactNode, useEffect, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Easing, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { type ChoiceCard, type Choices, rollChoice } from '@/api/choices';
import { useLanguage } from '@/hooks/queries';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { cardColors, posterText } from '@/lib/tierColors';
import { guideRef } from '@/store/guide';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { FriendsStack } from './FriendsToday';
import { RevealMark } from './marks';
import { PosterFact, usePosterStyles } from './Poster';
import { Pressable } from './Pressable';
import { DiceStage, useDice } from './QuestDice';

type Props = {
  cards: ChoiceCard[];
  city: string;
  day: string;
  note: string | null; // why there is a quest for home today
  onStart: (questId: string) => void;
  onShare?: (title: string) => void; // a finished quest as a picture
  onDecline: () => void;
  declining: boolean;
  full: boolean; // both quests of today are done
  rolls: number | null; // how often the dice can still be rolled today, null: not at all
  unlimited: boolean;
  onRolled: (next: Choices) => void;
  onOwn?: () => void; // write down a quest of one's own, or change it. Missing while the dice can still be rolled.
  onPair?: (questId: string) => void; // ask a friend to do this one too
};

// One quest is big, the others are lines below it. A tap makes one of them the big one.
// Nothing for today? Then the dice give another one.
export function TodayQuests({ cards, rolls, unlimited, onRolled, onOwn, ...card }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const lang = useLanguage();
  const [picked, setPicked] = useState<string | null>(null);
  const [moved, setMoved] = useState(false); // nothing moves when the page opens
  const { rolling, roll, ...dice } = useDice();
  const big = cards.find((c) => c.quest.id === picked) ?? cards[0];
  const others = cards.filter((c) => c !== big);
  const planned = cards.some((c) => c.kind === 'mine' && !c.done);

  function onPick(id: string) {
    feedback('tick');
    setMoved(true);
    setPicked(id);
  }

  async function onRoll() {
    try {
      const next = await roll(() => rollChoice(lang));
      if (!next) return;
      onRolled(next);
      setMoved(true);
      setPicked(next.rolled);
      const title = next.cards.find((c) => c.quest.id === next.rolled)?.quest.title;
      if (title) AccessibilityInfo.announceForAccessibility(t('roll.landed', { title }));
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }

  return (
    <View style={styles.wrap}>
      {rolling ? <DiceStage {...dice} /> : (
        <Appear key={big.quest.id} moves={moved}><Card {...card} card={big} onOwn={onOwn} /></Appear>
      )}
      {others.length || (!card.full && (rolls !== null || onOwn)) ? (
        <View ref={guideRef('others')} collapsable={false}>
          {others.map((c) => (
            <Pressable key={c.quest.id} accessibilityRole="button" accessibilityHint={t('choice.swapHint')} disabled={rolling} onPress={() => onPick(c.quest.id)}
              style={({ pressed }) => [styles.line, pressed && { opacity: 0.6 }]}>
              <View style={[styles.bar, { backgroundColor: cardColors[c.kind] }]} />
              <AppText variant="bodyStrong" style={styles.flex} numberOfLines={1}>{c.quest.title}</AppText>
              {c.done ? <Check size={18} color={colors.accent} accessibilityLabel={t('today.done')} />
                : c.quest.duration_minutes ? <AppText variant="secondary">{t('choice.min', { count: c.quest.duration_minutes })}</AppText> : null}
            </Pressable>
          ))}
          {card.full || !rolls ? null : (
            <Pressable accessibilityRole="button" accessibilityHint={t('roll.hint')} disabled={rolling} onPress={onRoll}
              style={({ pressed }) => [styles.line, (pressed || rolling) && { opacity: 0.6 }]}>
              <Dices size={20} color={colors.accent} />
              <AppText variant="bodyStrong" style={[styles.flex, { color: colors.accent }]}>{t('roll.button')}</AppText>
              {unlimited ? null : <AppText variant="secondary">{t('roll.left', { count: rolls })}</AppText>}
            </Pressable>
          )}
          {card.full || planned || !onOwn ? null : (
            <Pressable accessibilityRole="button" accessibilityHint={t('own.hint')} disabled={rolling} onPress={onOwn}
              style={({ pressed }) => [styles.line, pressed && { opacity: 0.6 }]}>
              <PencilLine size={20} color={colors.accent} />
              <AppText variant="bodyStrong" style={[styles.flex, { color: colors.accent }]}>{t('own.button')}</AppText>
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}

// The new big quest grows into place. Each one brings its own animation, so none can get stuck.
function Appear({ moves, children }: { moves: boolean; children: ReactNode }) {
  const styles = useStyles();
  const calm = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(moves && !calm ? 0 : 1));
  useEffect(() => {
    const animation = Animated.timing(shown, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [shown]);
  return (
    <Animated.View style={[styles.big, { opacity: shown, transform: [{ scale: shown.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
}

type CardProps = Omit<Props, 'cards' | 'rolls' | 'unlimited' | 'onRolled'> & { card: ChoiceCard };

function Card({ card: { kind, quest, done, with: partner }, city, day, note, full, onStart, onShare, onDecline, declining, onOwn, onPair }: CardProps) {
  const styles = useStyles();
  const poster = usePosterStyles();
  const { t } = useTranslation();
  const { height } = useWindowDimensions(); // small phones: a shorter description
  const color = cardColors[kind];
  const place = quest.indoor ? t('choice.atHome') : quest.place ?? quest.district_name ?? t('quest.anywhere');
  return (
    <View style={[styles.card, { backgroundColor: color }]}>
      <View style={styles.mark} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <RevealMark size={240} color={posterText.strong} simple={false} />
      </View>
      <View style={styles.texts}>
        <View ref={guideRef('quest')} collapsable={false} style={styles.texts}>
          <View style={styles.top}>
            <AppText variant="label" style={[poster.soft, styles.flex]}>{[t(`choice.kind.${kind}`, { city }), partner ? t('choice.with', { name: partner }) : null].filter(Boolean).join(' · ')}</AppText>
            {onPair && !partner && kind !== 'mine' && !(full && !done) ? (
              <Pressable accessibilityRole="button" accessibilityHint={t('pair.hint')} hitSlop={8} onPress={() => onPair(quest.id)}
                style={({ pressed }) => [styles.pairButton, pressed && { opacity: 0.6 }]}>
                <UserPlus size={14} color={posterText.strong} />
                <AppText variant="label" style={styles.strong}>{t('pair.button')}</AppText>
              </Pressable>
            ) : null}
          </View>
          <AppText style={[poster.headline, styles.headline]} accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit>{quest.title}</AppText>
          <AppText variant="body" style={[poster.description, styles.description]} numberOfLines={height < 700 ? 2 : undefined}>{kind === 'mine' ? t('own.text') : quest.description}</AppText>
        </View>
        <View style={poster.facts}>
          <PosterFact icon={<MapPin size={13} color={posterText.soft} />} text={place} />
          {quest.duration_minutes ? <PosterFact text={t('quest.minutes', { count: quest.duration_minutes })} /> : null}
        </View>
        {note && kind === 'home' ? <AppText variant="secondary" style={poster.soft}>{note}</AppText> : null}
        {kind === 'city' ? <FriendsStack day={day} /> : null}
      </View>
      {done ? (
        <View>
          <View style={styles.done}>
            <Check size={18} color={posterText.strong} strokeWidth={2.5} />
            <AppText variant="bodyStrong" style={styles.strong}>{t('today.done')}</AppText>
          </View>
          {onShare ? <Button variant="light" title={t('share.title')} icon={<Share2 size={18} color={color} />} onPress={() => onShare(quest.title)} /> : null}
        </View>
      ) : full ? null : (
        <View>
          <View ref={guideRef('start')} collapsable={false}>
            <Button variant="light" cue="start" title={t('choice.start')} icon={<ArrowUpRight size={20} color={color} />} onPress={() => onStart(quest.id)} />
          </View>
          {kind === 'friends' ? (
            <Button variant="ghostLight" title={t('choice.decline')} loading={declining} onPress={onDecline} style={styles.decline} />
          ) : kind === 'mine' && onOwn ? (
            <Button variant="ghostLight" title={t('own.change')} onPress={onOwn} style={styles.decline} />
          ) : null}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { flexGrow: 1, gap: spacing.sm },
  flex: { flex: 1 },
  big: { flexGrow: 1 },
  // As small as its content, so that the other quests fit below without scrolling.
  card: { flexGrow: 1, borderRadius: radius.poster, padding: spacing.lg, gap: spacing.md, justifyContent: 'space-between', overflow: 'hidden' },
  headline: { fontSize: 28, lineHeight: 32 },
  description: { fontSize: 15, lineHeight: 20 },
  mark: { position: 'absolute', right: -64, bottom: 72, opacity: 0.08 },
  texts: { gap: spacing.sm },
  strong: { color: posterText.strong },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 28 },
  pairButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 28, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: posterText.line },
  done: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: 54 },
  decline: { marginTop: spacing.xs, marginBottom: -spacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44, borderTopWidth: 1, borderTopColor: colors.line },
  bar: { width: 4, height: 22, borderRadius: 2 },
}));
