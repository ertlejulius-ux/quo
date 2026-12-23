import { Dices } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { QuestTier } from '@/api/types';
import { feedback } from '@/lib/haptics';
import { posterText, tierColors } from '@/lib/tierColors';
import { makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { usePosterStyles } from './Poster';

// The faces that flicker by while the die turns. The server decides what comes out,
// these only make the wait feel like a roll.
const FACES: QuestTier[] = ['easy', 'explore', 'social_light'];
const SPIN_MS = 1100;
const SLOW_DOWN = [110, 160, 230, 340, 460];

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Rolls until the answer is there: fast first, then slower and slower. Returns the answer.
export function useDice() {
  const { t } = useTranslation();
  const [rolling, setRolling] = useState(false);
  const [face, setFace] = useState(0);
  const [slide] = useState(() => new Animated.Value(1));
  const [turn] = useState(() => new Animated.Value(0));
  const alive = useRef(true);
  const busy = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  function flick(index: number) {
    setFace(index % FACES.length);
    feedback('tick');
    slide.setValue(0);
    Animated.timing(slide, { toValue: 1, duration: 70, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }

  // Null when it is rolling already or the page is gone. Throws what `ask` throws.
  async function roll<T>(ask: () => Promise<T>): Promise<T | null> {
    if (busy.current) return null;
    busy.current = true;
    setRolling(true);
    AccessibilityInfo.announceForAccessibility(t('roll.rolling'));
    const calm = await AccessibilityInfo.isReduceMotionEnabled().catch(() => true);
    turn.setValue(0);
    const spin = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 520, easing: Easing.linear, useNativeDriver: true }));
    if (!calm) spin.start();
    const answer = ask().then((value) => ({ value }), (error: unknown) => ({ error }));
    try {
      let i = 0;
      const until = Date.now() + (calm ? 0 : SPIN_MS);
      while (alive.current && Date.now() < until) {
        flick(i++);
        await wait(70);
      }
      const result = await answer;
      if ('error' in result) throw result.error;
      for (const ms of calm ? [] : SLOW_DOWN) {
        if (!alive.current) break;
        flick(i++);
        await wait(ms);
      }
      if (alive.current) feedback('success');
      return result.value;
    } finally {
      spin.stop();
      busy.current = false;
      if (alive.current) setRolling(false);
    }
  }

  return { rolling, roll, face, slide, turn };
}

type Props = Pick<ReturnType<typeof useDice>, 'face' | 'slide' | 'turn'>;

// Takes the place of the big quest while it rolls.
export function DiceStage({ face, slide, turn }: Props) {
  const styles = useStyles();
  const poster = usePosterStyles();
  const { t } = useTranslation();
  return (
    <View style={[styles.stage, { backgroundColor: tierColors[FACES[face]] }]} accessible accessibilityRole="image" accessibilityLabel={t('roll.rolling')}>
      <Animated.View style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
        <Dices size={64} color={posterText.strong} strokeWidth={1.5} />
      </Animated.View>
      <Animated.View style={{ opacity: slide, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) }] }}>
        <AppText style={poster.headline}>{t(`tiers.${FACES[face]}`)}</AppText>
      </Animated.View>
      <View style={styles.faces}>
        {FACES.map((tier, i) => <View key={tier} style={[styles.dot, i === face && styles.dotOn]} />)}
      </View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  stage: { flexGrow: 1, minHeight: 280, borderRadius: radius.poster, padding: spacing.xl, gap: spacing.xl, alignItems: 'center', justifyContent: 'center' },
  faces: { flexDirection: 'row', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: radius.pill, borderWidth: 1, borderColor: posterText.soft },
  dotOn: { backgroundColor: posterText.strong, borderColor: posterText.strong },
}));
