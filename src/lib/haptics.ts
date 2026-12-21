import * as Haptics from 'expo-haptics';
import { AppState, Platform } from 'react-native';

import { useSettingsStore } from '@/store/settings';

export const stampTiming = { press: 215, release: 345, finish: 650 };

type Cue = 'tick' | 'tap' | 'start' | 'reaction' | 'success' | 'quest' | 'level' | 'error';
const impact = Haptics.ImpactFeedbackStyle;
const notification = Haptics.NotificationFeedbackType;
let pending: ReturnType<typeof setTimeout>[] = [];
let lastTick = 0;

export function stopHaptics() {
  pending.forEach(clearTimeout);
  pending = [];
}

// Never delay navigation or scoring while the device plays a cue.
export function feedback(cue: Cue) {
  const mode = useSettingsStore.getState().haptics;
  if (mode === 'off' || Platform.OS === 'web' || AppState.currentState !== 'active') return;
  if (cue === 'tick' && Date.now() - lastTick < 60) return;
  if (cue === 'tick') lastTick = Date.now();
  stopHaptics();
  const play = (action: () => Promise<void>, delay = 0) => {
    const run = () => {
      if (AppState.currentState === 'active' && useSettingsStore.getState().haptics !== 'off') {
        void action().catch(() => undefined);
      }
    };
    if (delay) pending.push(setTimeout(run, delay));
    else run();
  };
  const hit = (style: Haptics.ImpactFeedbackStyle, delay = 0) => play(() => Haptics.impactAsync(style), delay);
  if (mode === 'soft') {
    if (cue === 'success' || cue === 'quest' || cue === 'level') play(() => Haptics.notificationAsync(notification.Success));
    else if (cue !== 'tick') hit(impact.Light);
    return;
  }
  switch (cue) {
    case 'tick': play(() => Haptics.selectionAsync()); break;
    case 'tap': hit(impact.Medium); break;
    case 'start': hit(impact.Rigid); hit(impact.Heavy, 90); break;
    case 'reaction': hit(impact.Soft); hit(impact.Rigid, 70); break;
    case 'error': play(() => Haptics.notificationAsync(notification.Error)); break;
    case 'success':
      hit(impact.Light);
      hit(impact.Medium, 85);
      hit(impact.Heavy, 185);
      break;
    case 'quest':
    case 'level':
      hit(impact.Medium);
      hit(impact.Rigid, 100);
      hit(impact.Heavy, stampTiming.press);
      play(() => Haptics.notificationAsync(notification.Success), stampTiming.release);
      if (cue === 'level') hit(impact.Heavy, stampTiming.finish);
      break;
  }
}
