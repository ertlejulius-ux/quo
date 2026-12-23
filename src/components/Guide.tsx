import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { feedHours } from '@/api/places';
import { useChoices } from '@/hooks/choices';
import { useEventsTab } from '@/hooks/useEventsTab';
import { arrowPath, bubbleTop } from '@/lib/guidePath';
import { feedback } from '@/lib/haptics';
import { useHome } from '@/lib/home';
import { TODAY } from '@/lib/nav';
import { lockSupported } from '@/store/lock';
import { type Box, type GuideId, showOnPage, whereIs } from '@/store/guide';
import { useUserId } from '@/store/session';
import { guideDone, useSettingsStore } from '@/store/settings';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Pressable } from './Pressable';

type Tab = '/' | '/friends' | '/map' | '/events';
type Step = { id: GuideId; tab: Tab };

const STEPS: Step[] = [
  { id: 'quest', tab: '/' },
  { id: 'others', tab: '/' },
  { id: 'start', tab: '/' },
  { id: 'week', tab: '/' },
  { id: 'friends', tab: '/friends' },
  { id: 'map', tab: '/map' },
  { id: 'events', tab: '/events' },
  { id: 'profile', tab: '/' },
  { id: 'setup', tab: '/' },
];
const TABS: string[] = ['/', '/friends', '/map', '/events'];
const PAD = 8;
const PATIENCE = 4000; // something that is not there by then is skipped

const Line = Animated.createAnimatedComponent(Path);

// Explains the app inside the app: everything goes dark except one thing, an arrow points at
// it, one or two sentences say what it is for. Goes on where it was left.
export function useGuiding() {
  const userId = useUserId();
  return useSettingsStore((s) => (userId ? (s.guide[userId] ?? 0) : guideDone)) < guideDone;
}

export function Guide() {
  const userId = useUserId();
  const pathname = usePathname();
  const showEvents = useEventsTab();
  const at = useSettingsStore((s) => (userId ? (s.guide[userId] ?? 0) : guideDone));
  const setGuide = useSettingsStore((s) => s.setGuide);
  const { home } = useHome();
  const day = useChoices().data;
  const steps = STEPS.filter((s) => (s.id !== 'events' || showEvents) && (s.id !== 'setup' || !home));
  const step = at < guideDone ? steps[at] : undefined;
  const forward = useRef(true);

  function go(to: number) {
    if (!userId) return;
    forward.current = to > at;
    const next = steps[to];
    setGuide(userId, next ? to : guideDone);
    const tab = next?.tab ?? '/';
    if (tab !== pathname) router.navigate(tab === '/' ? TODAY : tab);
  }

  // Started again after a break or from the settings, or the last step pointed at another tab.
  const onTab = TABS.includes(pathname);
  useEffect(() => {
    if (step && onTab && step.tab !== pathname) router.navigate(step.tab === '/' ? TODAY : step.tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step?.id, onTab]);

  // Today first has to know its quests, or there is nothing to point at.
  if (!step || pathname !== step.tab || !day) return null;
  return (
    <Spot key={step.id} step={step} number={at + 1} total={steps.length}
      onNext={() => { feedback('tick'); go(at + 1); if (step.id === 'setup') router.push('/setup'); }}
      onBack={at > 0 ? () => go(at - 1) : undefined}
      onSkip={() => go(steps.length)}
      onMissing={() => go(forward.current || at === 0 ? at + 1 : at - 1)} />
  );
}

type SpotProps = {
  step: Step; number: number; total: number;
  onNext: () => void; onBack?: () => void; onSkip: () => void; onMissing: () => void;
};

function Spot({ step, number, total, onNext, onBack, onSkip, onMissing }: SpotProps) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [box, setBox] = useState<Box | null>(null);
  const [tall, setTall] = useState(0); // height of the bubble
  const text = useRef<React.ComponentRef<typeof View>>(null);

  // The page may still be loading or sliding in: look until it stands still.
  useEffect(() => {
    let gone = false;
    const since = Date.now();
    let last = '';
    let shown = false;
    async function look() {
      const found = await whereIs(step.id);
      if (gone) return;
      if (found && !shown) {
        shown = true;
        showOnPage(step.id, found);
        timer = setTimeout(look, 60);
        return;
      }
      const inside = found && found.x > -2 && found.x + found.width < width + 2 && found.y < height - 20 ? found : null;
      const now = JSON.stringify(inside);
      if (inside && now === last) setBox((old) => (JSON.stringify(old) === now ? old : inside));
      last = now;
      if (!inside && Date.now() - since > PATIENCE) return onMissing();
      timer = setTimeout(look, inside ? 250 : 100);
    }
    let timer = setTimeout(look, 60);
    return () => { gone = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.id, width, height]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { (onBack ?? onSkip)(); return true; });
    return () => sub.remove();
  }, [onBack, onSkip]);

  const ready = !!box && tall > 0;
  useEffect(() => {
    if (!ready || !text.current) return;
    if (Platform.OS !== 'web') AccessibilityInfo.sendAccessibilityEvent(text.current, 'focus');
  }, [ready]);

  if (!box) return <View style={styles.wait} />; // no taps while the page is changing

  // The lit part, never larger than the screen.
  const hole = {
    x: Math.max(6, box.x - PAD), y: Math.max(insets.top, box.y - PAD),
    right: Math.min(width - 6, box.x + box.width + PAD), bottom: Math.min(height - 6, box.y + box.height + PAD),
  };
  const round = Math.min(radius.poster, (hole.bottom - hole.y) / 2, (hole.right - hole.x) / 2);
  const w = hole.right - hole.x - 2 * round;
  const h = hole.bottom - hole.y - 2 * round;
  const ring = `M${hole.x + round} ${hole.y}h${w}a${round} ${round} 0 0 1 ${round} ${round}v${h}a${round} ${round} 0 0 1 ${-round} ${round}h${-w}a${round} ${round} 0 0 1 ${-round} ${-round}v${-h}a${round} ${round} 0 0 1 ${round} ${-round}z`;
  const bubble = Math.min(width - 2 * layout.screenPadding, 420);
  const { top, above } = bubbleTop({ hole, tall, height, safeTop: insets.top + 8, safeBottom: Math.max(insets.bottom, 12) });
  const arrow = arrowPath({ hole, above, edge: above ? top + tall : top, width });
  const last = number === total;
  const words = t(step.id === 'setup' && lockSupported ? 'guide.setup.textLock' : `guide.${step.id}.text`, { hours: feedHours() });

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal onAccessibilityEscape={onSkip}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={`M0 0h${width}v${height}h${-width}z${ring}`} fill="#000" fillOpacity={0.72} fillRule="evenodd" />
        <Path d={ring} fill="none" stroke={colors.onDeep} strokeWidth={2} />
      </Svg>
      {/* Everything else is off. A tap on the lit part goes on, too. */}
      <View style={StyleSheet.absoluteFill} />
      <Pressable onPress={onNext} accessible={false} importantForAccessibility="no"
        style={{ position: 'absolute', left: hole.x, top: hole.y, width: hole.right - hole.x, height: hole.bottom - hole.y }} />
      {tall > 0 && arrow ? <Arrow line={arrow.line} head={arrow.head} length={arrow.length} width={width} height={height} color={colors.onDeep} /> : null}
      <Animated.View entering={FadeIn.duration(200)} onLayout={(e) => setTall(e.nativeEvent.layout.height)}
        style={[styles.bubble, { width: bubble, left: (width - bubble) / 2, top, opacity: tall ? 1 : 0 }]}>
        <View ref={text} accessible accessibilityRole="text" style={styles.texts}
          accessibilityLabel={`${t('guide.stepA11y', { step: number, total })}. ${t(`guide.${step.id}.title`)}. ${words}`}>
          <AppText variant="label" maxFontSizeMultiplier={1.4}>{t('guide.step', { step: number, total })}</AppText>
          <AppText variant="heading" maxFontSizeMultiplier={1.5}>{t(`guide.${step.id}.title`)}</AppText>
          <AppText variant="body" maxFontSizeMultiplier={1.5}>{words}</AppText>
        </View>
        <View style={styles.buttons}>
          {last && step.id !== 'setup' ? null : <Button title={t(last ? 'home.later' : 'guide.skip')} variant="ghost" onPress={onSkip} style={styles.flex} />}
          <Button title={t(step.id === 'setup' ? 'guide.setup.go' : last ? 'guide.done' : 'common.continue')} cue="none" onPress={onNext} style={styles.flex} />
        </View>
      </Animated.View>
    </View>
  );
}

// Draws itself from the text to the thing. Stands still with "reduce motion".
function Arrow({ line, head, length, width, height, color }: { line: string; head: string; length: number; width: number; height: number; color: string }) {
  const drawn = useSharedValue(0);
  useEffect(() => {
    drawn.value = 0;
    drawn.value = withDelay(160, withTiming(1, { duration: 420, easing: Easing.inOut(Easing.cubic) }));
  }, [drawn, line]);
  const body = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.value) }));
  const tip = useAnimatedProps(() => ({ opacity: Math.max(0, drawn.value * 4 - 3) }));
  const stroke = { fill: 'none', stroke: color, strokeWidth: 2.25, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Line d={line} {...stroke} strokeDasharray={[length, length]} animatedProps={body} />
      <Line d={head} {...stroke} animatedProps={tip} />
    </Svg>
  );
}

const useStyles = makeStyles((colors) => ({
  wait: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.72)' },
  bubble: { position: 'absolute', padding: spacing.xl, gap: spacing.lg, borderRadius: radius.poster, backgroundColor: colors.surface },
  texts: { gap: spacing.xs },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
}));
