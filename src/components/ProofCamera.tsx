import { CameraView, type FlashMode } from 'expo-camera';
import { Timer, TimerOff, X, Zap, ZapOff } from 'lucide-react-native';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { feedback } from '@/lib/haptics';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { Pressable } from './Pressable';

type Props = {
  side: 'back' | 'front';
  title: string;
  hint: string;
  note?: string;
  problem?: string | null;
  step: number; // 1 or 2
  onPhoto: (uri: string) => void;
  onError: (error: unknown) => void;
  onClose: () => void;
};

// Zoom goes from 0 to 1. On iPhones it grows evenly in steps of "times", on Android it follows
// the crop, so twice as near sits at a different number. A full zoom would only be blurry.
const TWICE = Platform.OS === 'android' ? 0.55 : 0.145;
const ZOOM_MAX = Platform.OS === 'android' ? 0.85 : 0.36;
const ULTRA_WIDE = 'AVCaptureDeviceTypeBuiltInUltraWideCamera';
const flashModes = ['off', 'auto', 'on'] as const;

// The camera with what one expects of it: two fingers or a tap to zoom, flash, self-timer.
export function ProofCamera({ side, title, hint, note, problem, step, onPhoto, onError, onClose }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const camera = useRef<CameraView>(null);
  const front = side === 'front';
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [wide, setWide] = useState(false);
  const [hasWide, setHasWide] = useState(false);
  const [flash, setFlash] = useState<(typeof flashModes)[number]>('off');
  const [timer, setTimer] = useState(false);
  const [count, setCount] = useState(0);
  const pinchStart = useRef(0);
  const zoomNow = useRef(0);

  function zoomTo(next: number) {
    zoomNow.current = next;
    setZoom(next);
  }
  // These run when fingers move, never while drawing. The lint rule cannot tell.
  /* eslint-disable react-hooks/refs */
  const pinch = useMemo(() => Gesture.Pinch().runOnJS(true)
    .onStart(() => { pinchStart.current = zoomNow.current; })
    .onUpdate((e) => {
      // Fingers twice as far apart = twice as near.
      const value = Math.max(0, Math.min(ZOOM_MAX, pinchStart.current + Math.log2(Math.max(0.1, e.scale)) * TWICE));
      zoomNow.current = value;
      setZoom(value);
    }), []);
  /* eslint-enable react-hooks/refs */

  // Self-timer: counts down, then takes the photo.
  const shoot = useRef<() => void>(() => {});
  useEffect(() => {
    if (count === 0) return;
    const id = setTimeout(() => {
      if (count === 1) shoot.current();
      else feedback('tick');
      setCount(count - 1);
    }, 1000);
    return () => clearTimeout(id);
  }, [count]);

  async function take() {
    if (!camera.current || !ready || busy) return;
    setBusy(true);
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.85 });
      feedback('tap');
      onPhoto(photo.uri);
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { shoot.current = () => void take(); });

  const flashMode: FlashMode = front ? (flash === 'off' ? 'off' : 'screen') : flash;
  const near = zoom > TWICE / 2;
  const chips = front ? [] : [
    ...(hasWide ? [{ key: '0.5', label: t('camera.wide'), on: wide, wide: true, zoom: 0 }] : []),
    { key: '1', label: '1×', on: !wide && !near, wide: false, zoom: 0 },
    { key: '2', label: '2×', on: !wide && near, wide: false, zoom: TWICE },
  ];

  return (
    <SafeAreaView style={styles.canvas} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <IconButton plain icon={<X size={24} color={colors.onDeep} />} onPress={onClose} accessibilityLabel={t('common.close')} />
        <AppText variant="label" style={styles.soft}>{t('proof.progress', { step })}</AppText>
        <View style={styles.tools}>
          {front ? (
            <Tool label={t(timer ? 'camera.timerOn' : 'camera.timerOff')} text={timer ? '3 s' : undefined} on={timer} onPress={() => setTimer(!timer)}
              icon={timer ? <Timer size={20} color={colors.canvas} /> : <TimerOff size={20} color={colors.onDeep} />} />
          ) : null}
          <Tool label={t(`camera.flash.${flash}`)} text={flash === 'auto' ? 'Auto' : undefined} on={flash !== 'off'}
            onPress={() => setFlash(front ? (flash === 'off' ? 'on' : 'off') : flashModes[(flashModes.indexOf(flash) + 1) % 3])}
            icon={flash === 'off' ? <ZapOff size={20} color={colors.onDeep} /> : <Zap size={20} color={colors.canvas} />} />
        </View>
      </View>

      <GestureDetector gesture={pinch}>
        <View style={styles.previewWrap} collapsable={false}>
          <View style={styles.preview}>
            <CameraView
              ref={camera}
              style={styles.fill}
              facing={side}
              mirror={front}
              zoom={zoom}
              flash={flashMode}
              selectedLens={wide && !front ? ULTRA_WIDE : undefined}
              onAvailableLensesChanged={(e) => { if (!front) setHasWide(e.lenses.some((l) => l.deviceType === ULTRA_WIDE)); }}
              onCameraReady={() => setReady(true)}
              onMountError={(e) => onError(new Error(e.message))}
              accessibilityLabel={t(front ? 'proof.a11yFrontCamera' : 'proof.a11yBackCamera')}
            />
            {count > 0 ? (
              <View style={styles.countdown} pointerEvents="none" accessibilityLiveRegion="assertive">
                <AppText style={styles.count}>{count}</AppText>
              </View>
            ) : null}
            {chips.length ? (
              <View style={styles.zoomRow} pointerEvents="box-none">
                {chips.map((c) => (
                  <Pressable key={c.key} accessibilityRole="button" accessibilityState={{ selected: c.on }} hitSlop={6}
                    accessibilityLabel={t('camera.zoom', { factor: c.label })}
                    onPress={() => { feedback('tick'); setWide(c.wide); zoomTo(c.zoom); }} style={[styles.chip, c.on && styles.chipOn]}>
                    <AppText variant="label" style={{ color: c.on ? colors.canvas : colors.onDeep }}>{c.label}</AppText>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        </View>
      </GestureDetector>

      <View style={styles.texts}>
        <AppText variant="heading" style={styles.light} accessibilityLiveRegion="polite">{hint}</AppText>
        <AppText variant="secondary" style={styles.soft} numberOfLines={1}>{title}</AppText>
        {problem || note ? <AppText variant="label" style={styles.soft} accessibilityLiveRegion={problem ? 'assertive' : 'none'}>{problem ?? note}</AppText> : null}
      </View>

      <View style={styles.shutterRow}>
        <Pressable
          onPress={() => { if (count > 0) setCount(0); else if (front && timer) { feedback('tick'); setCount(3); } else void take(); }}
          disabled={!ready || busy}
          accessibilityRole="button"
          accessibilityLabel={t(front ? 'proof.shutterSelfie' : 'proof.shutterPlace')}
          style={({ pressed }) => [styles.shutter, (pressed || !ready || busy) && { opacity: 0.5 }]}
        >
          <View style={styles.shutterInner} />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function Tool({ icon, text, label, on, onPress }: { icon: ReactNode; text?: string; label: string; on: boolean; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }}
      onPress={() => { feedback('tick'); onPress(); }} style={[styles.tool, on && styles.chipOn]}>
      {icon}
      {text ? <AppText variant="label" style={{ color: on ? colors.canvas : colors.onDeep }}>{text}</AppText> : null}
    </Pressable>
  );
}

const SHUTTER = 78;

const useStyles = makeStyles((colors) => ({
  canvas: { flex: 1, backgroundColor: colors.canvas, paddingHorizontal: layout.screenPadding },
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginLeft: -spacing.sm, minHeight: 48 },
  tools: { flexDirection: 'row', gap: spacing.sm, minWidth: 48, justifyContent: 'flex-end' },
  tool: {
    minWidth: layout.minTouchSize, height: layout.minTouchSize, borderRadius: radius.pill, paddingHorizontal: spacing.md,
    flexDirection: 'row', gap: spacing.xs, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.onDeepMuted,
  },
  previewWrap: { flex: 1, alignItems: 'center', paddingVertical: spacing.md },
  preview: { height: '100%', maxWidth: '100%', aspectRatio: 4 / 5, borderRadius: radius.card, overflow: 'hidden', backgroundColor: colors.canvas },
  zoomRow: { position: 'absolute', left: 0, right: 0, bottom: spacing.md, flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  chip: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas + '99' },
  chipOn: { backgroundColor: colors.onDeep, borderColor: colors.onDeep },
  countdown: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  count: { color: colors.onDeep, fontSize: 120, lineHeight: 130 },
  texts: { alignItems: 'center', gap: spacing.xs, paddingBottom: spacing.md },
  light: { color: colors.onDeep, textAlign: 'center' },
  soft: { color: colors.onDeepMuted, textAlign: 'center' },
  shutterRow: { alignItems: 'center', paddingBottom: spacing.sm },
  shutter: { width: SHUTTER, height: SHUTTER, borderRadius: SHUTTER / 2, borderWidth: 4, borderColor: colors.onDeep, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: SHUTTER - 16, height: SHUTTER - 16, borderRadius: SHUTTER / 2, backgroundColor: colors.onDeep },
}));
