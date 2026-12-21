import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Easing, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { rollAlternative } from '@/api/growth';
import type { QuestTier, Today } from '@/api/types';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { posterText, tierColors } from '@/lib/tierColors';
import { makeStyles, radius, spacing, useColors } from '@/theme';
import { Dices } from 'lucide-react-native';
import { RevealMark } from './marks';

import { AppText } from './AppText';
import { Button } from './Button';
import { QuestCard } from './QuestCard';

type Props = {
  today: Today;
  lang: string;
  onRolled: (next: Today) => void;
  onOpen: (questId: string) => void;
};

// The faces that flicker by while the reel spins. The server decides the
// result; these only make the wait feel like a roll.
const FACES: QuestTier[] = ['easy', 'explore', 'social_light'];
const SPIN_MS = 1400;
const SLOW_DOWN = [110, 160, 230, 340, 480];

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Rolls the alternative quest of the day at random. Before the first roll the
// alternative stays hidden, afterwards the landed quest stays for the day.
export function AlternativeRoll({ today, lang, onRolled, onOpen }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  // Same size as the quest poster on Today, so rolling feels like the same card.
  const posterHeight = Math.min(460, Math.max(260, height * 0.42));
  const rolled = (today.alt_rolls ?? 0) > 0;
  const left = today.alt_rolls_left ?? 0;
  const [spinning, setSpinning] = useState(false);
  const [face, setFace] = useState(0);
  const [slide] = useState(() => new Animated.Value(1));
  const [landed] = useState(() => new Animated.Value(1));
  const [turn] = useState(() => new Animated.Value(0));
  const alive = useRef(true);
  const busy = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const flick = useCallback(
    (index: number, reduced: boolean) => {
      setFace(index % FACES.length);
      feedback('tick');
      if (reduced) return;
      slide.setValue(0);
      Animated.timing(slide, { toValue: 1, duration: 70, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    },
    [slide],
  );

  async function roll() {
    if (busy.current || left < 1) return;
    busy.current = true;
    setSpinning(true);
    const reduced = await AccessibilityInfo.isReduceMotionEnabled().catch(() => true);
    turn.setValue(0);
    const spin = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 520, easing: Easing.linear, useNativeDriver: true }));
    if (!reduced) spin.start();
    AccessibilityInfo.announceForAccessibility(t('roll.rolling'));
    const request = rollAlternative(lang).then(
      (next) => ({ next }),
      (error: unknown) => ({ error }),
    );
    try {
      let i = 0;
      const until = Date.now() + (reduced ? 0 : SPIN_MS);
      while (alive.current && Date.now() < until) {
        flick(i++, reduced);
        await wait(70);
      }
      const result = await request;
      if (!alive.current) return;
      if ('error' in result) {
        Alert.alert(errorMessage(result.error));
        return;
      }
      if (!reduced) {
        for (const ms of SLOW_DOWN) {
          if (!alive.current) return;
          flick(i++, false);
          await wait(ms);
        }
      }
      landed.setValue(reduced ? 1 : 0);
      onRolled(result.next);
      if (!reduced) Animated.spring(landed, { toValue: 1, friction: 6, tension: 70, useNativeDriver: true }).start();
      feedback('success');
      AccessibilityInfo.announceForAccessibility(t('roll.landed', { title: result.next.easy.title }));
    } finally {
      spin.stop();
      busy.current = false;
      if (alive.current) setSpinning(false);
    }
  }

  // One stage for waiting and rolling: the colour flickers through the difficulties,
  // the die turns, the name of the face drops in.
  const stage = (
    <View
      style={[styles.stage, { minHeight: posterHeight, backgroundColor: spinning ? tierColors[FACES[face]] : colors.accentDeep }]}
      accessibilityRole={spinning ? 'image' : undefined}
      accessibilityLabel={spinning ? t('roll.rolling') : undefined}
    >
      <View style={styles.markLayer} pointerEvents="none">
        <RevealMark size={300} color={posterText.strong} />
      </View>
      {/* Laid out like the quest poster: chip and die on top, big title at the bottom. */}
      <View style={styles.stageTop}>
        <View style={styles.chip}>
          <AppText variant="label" style={styles.chipText}>{t('roll.eyebrow')}</AppText>
        </View>
        <Animated.View style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
          <Dices size={44} color={posterText.strong} strokeWidth={1.6} />
        </Animated.View>
      </View>
      <View style={styles.stageBottom}>
        {spinning ? (
          <Animated.View style={{ opacity: slide, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) }] }}>
            <AppText variant="display" style={styles.stageTitle}>{t(`tiers.${FACES[face]}`)}</AppText>
          </Animated.View>
        ) : (
          <>
            <AppText variant="display" style={styles.stageTitle}>{t('roll.title')}</AppText>
            <AppText variant="body" style={styles.stageText}>{t('roll.text')}</AppText>
          </>
        )}
        <View style={styles.faces}>
          {FACES.map((tier, i) => (
            <View key={tier} style={[styles.dot, { backgroundColor: tierColors[tier] }, spinning && i === face && styles.dotOn]} />
          ))}
        </View>
      </View>
    </View>
  );

  if (spinning || !rolled) {
    return (
      <View style={styles.wrap}>
        {stage}
        {spinning ? null : (
          <>
            <Button title={t('roll.button')} icon={<Dices size={20} color={colors.onDeep} />} onPress={roll}
              disabled={left < 1} accessibilityHint={t('roll.hint')} />
            {left < 1 ? <AppText variant="secondary" style={styles.center}>{t('roll.none')}</AppText> : null}
          </>
        )}
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Animated.View style={{ flex: 1, opacity: landed, transform: [{ scale: landed.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }}>
        <QuestCard quest={today.easy} variant="main" onStart={() => onOpen(today.easy.id)} />
      </Animated.View>
      {left > 0 ? (
        <Button title={today.test_mode ? t('roll.againTest') : t('roll.againLeft', { count: left })} variant="ghost" icon={<Dices size={18} color={colors.text} />} onPress={roll} />
      ) : (
        <AppText variant="secondary" style={styles.center}>{t('roll.none')}</AppText>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { flex: 1, gap: spacing.md, justifyContent: 'center' },
  stage: {
    flex: 1,
    maxHeight: 560,
    borderRadius: 28,
    justifyContent: 'space-between',
    overflow: 'hidden',
    padding: spacing.xl,
  },
  stageTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stageBottom: { gap: spacing.sm },
  chip: { backgroundColor: posterText.strong, borderRadius: 8, paddingHorizontal: spacing.md, minHeight: 24, justifyContent: 'center' },
  chipText: { color: posterText.ink },
  dotOn: { transform: [{ scale: 1.5 }], borderColor: posterText.strong },
  markLayer: { position: 'absolute', top: -60, right: -80, opacity: 0.08 },
  stageTitle: { color: posterText.strong, fontSize: 34, lineHeight: 38, letterSpacing: -0.6 },
  stageText: { color: posterText.soft, maxWidth: 300 },
  faces: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  dot: { width: 12, height: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: posterText.soft },
  center: { textAlign: 'center', color: colors.muted },
}));
