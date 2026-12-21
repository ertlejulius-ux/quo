import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Easing, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { rollAlternative } from '@/api/growth';
import type { QuestTier, Today } from '@/api/types';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { posterText, tierColors } from '@/lib/tierColors';
import { makeStyles, radius, spacing } from '@/theme';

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
  const { t } = useTranslation();
  const rolled = (today.alt_rolls ?? 0) > 0;
  const left = today.alt_rolls_left ?? 0;
  const [spinning, setSpinning] = useState(false);
  const [face, setFace] = useState(0);
  const [slide] = useState(() => new Animated.Value(1));
  const [landed] = useState(() => new Animated.Value(1));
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
      busy.current = false;
      if (alive.current) setSpinning(false);
    }
  }

  const reel = (
    <View
      style={[styles.reel, { backgroundColor: tierColors[FACES[face]] }]}
      accessibilityRole="image"
      accessibilityLabel={t('roll.rolling')}
    >
      <Animated.View style={{ opacity: slide, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) }] }}>
        <AppText variant="display" style={styles.reelText}>
          {t(`tiers.${FACES[face]}`)}
        </AppText>
      </Animated.View>
    </View>
  );

  if (spinning) {
    return <View style={styles.wrap}>{reel}</View>;
  }

  if (!rolled) {
    return (
      <View style={styles.wrap}>
        <View style={styles.idle}>
          <AppText variant="label" style={styles.idleLabel}>{t('roll.eyebrow')}</AppText>
          <AppText variant="display" style={styles.idleTitle}>{t('roll.title')}</AppText>
          <AppText variant="secondary" style={styles.idleText}>{t('roll.text')}</AppText>
          <View style={styles.faces}>
            {FACES.map((tier) => (
              <View key={tier} style={[styles.dot, { backgroundColor: tierColors[tier] }]} />
            ))}
          </View>
        </View>
        <Button title={t('roll.button')} onPress={roll} disabled={left < 1} accessibilityHint={t('roll.hint')} />
        {left < 1 ? <AppText variant="secondary">{t('roll.none')}</AppText> : null}
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Animated.View style={{ opacity: landed, transform: [{ scale: landed.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }}>
        <QuestCard quest={today.easy} variant="easy" onStart={() => onOpen(today.easy.id)} />
      </Animated.View>
      {left > 0 ? (
        <View style={styles.again}>
          <Button title={t('roll.again')} variant="ghost" onPress={roll} style={styles.againButton} />
          <AppText variant="secondary">{t('roll.left', { count: left })}</AppText>
        </View>
      ) : (
        <AppText variant="secondary">{t('roll.none')}</AppText>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { gap: spacing.lg },
  reel: {
    minHeight: 220,
    borderRadius: radius.cardLarge,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: spacing.xl,
  },
  reelText: { color: posterText.strong, textAlign: 'center', textTransform: 'lowercase' },
  idle: {
    borderRadius: radius.cardLarge,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  idleLabel: { color: colors.muted },
  idleTitle: { color: colors.text },
  idleText: { color: colors.muted },
  faces: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  dot: { width: 14, height: 14, borderRadius: radius.pill },
  again: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  againButton: { alignSelf: 'flex-start' },
}));
