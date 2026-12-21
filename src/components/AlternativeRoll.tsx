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
import { PosterChip, PosterFrame, posterMinHeight, usePosterStyles } from './Poster';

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
  const poster = usePosterStyles();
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
  // The same poster as the quest of the day: chip and die on top, headline, then the button
  // inside the poster (where the quest has "start").
  const stage = (
    <PosterFrame color={spinning ? tierColors[FACES[face]] : colors.accentDeep} minHeight={posterMinHeight(height)}>
      <View style={styles.stageText} accessibilityRole={spinning ? 'image' : undefined}
        accessibilityLabel={spinning ? t('roll.rolling') : undefined}>
        <View style={[poster.top, styles.between]}>
          <PosterChip label={t('roll.eyebrow')} />
          <Animated.View style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
            <Dices size={36} color={posterText.strong} strokeWidth={1.6} />
          </Animated.View>
        </View>
        {spinning ? (
          <Animated.View style={{ opacity: slide, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) }] }}>
            <AppText style={[poster.headline, styles.lower]}>{t(`tiers.${FACES[face]}`)}</AppText>
          </Animated.View>
        ) : (
          <>
            <AppText style={[poster.headline, styles.lower]} accessibilityRole="header">{t('roll.title')}</AppText>
            <AppText variant="body" style={poster.description}>{t('roll.text')}</AppText>
          </>
        )}
        <View style={styles.faces}>
          {FACES.map((tier, i) => (
            <View key={tier} style={[styles.dot, { backgroundColor: tierColors[tier] }, spinning && i === face && styles.dotOn]} />
          ))}
        </View>
      </View>
      {spinning ? <View style={styles.buttonSpace} /> : left < 1 ? (
        <AppText variant="bodyStrong" style={[styles.center, poster.soft]}>{t('roll.none')}</AppText>
      ) : (
        <Button variant="light" title={t('roll.button').toLowerCase()} icon={<Dices size={20} color={colors.accentDeep} />}
          onPress={roll} accessibilityHint={t('roll.hint')} />
      )}
    </PosterFrame>
  );

  if (spinning || !rolled) {
    return <View style={styles.wrap}>{stage}</View>;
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
  dotOn: { transform: [{ scale: 1.5 }], borderColor: posterText.strong },
  stageText: { gap: spacing.md },
  between: { justifyContent: 'space-between' },
  lower: { textTransform: 'lowercase' },
  buttonSpace: { height: 54 },
  faces: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  dot: { width: 12, height: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: posterText.soft },
  center: { textAlign: 'center', color: colors.muted },
}));
