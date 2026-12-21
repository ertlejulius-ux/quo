import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/theme';

export const nativeGlass = Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
export const barHeight = 60;

// Space the floating tab bar takes at the bottom of a tab screen.
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return barHeight + Math.max(10, insets.bottom) + spacing.md;
}

// One shared accessibility subscription for all visible glass controls.
let enabled = nativeGlass;
const listeners = new Set<() => void>();
let stop: (() => void) | undefined;

function update(reduced: boolean) {
  enabled = !reduced;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  if (!nativeGlass) return () => {};
  listeners.add(listener);
  if (!stop) {
    let pending = true;
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', value => {
      pending = false;
      update(value);
    });
    AccessibilityInfo.isReduceTransparencyEnabled().then(value => {
      if (pending) update(value);
    }).catch(() => {});
    stop = () => { pending = false; sub.remove(); };
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) { stop?.(); stop = undefined; }
  };
}

const snapshot = () => enabled;
export function useGlassEnabled() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
