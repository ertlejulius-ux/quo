import { router, usePathname } from 'expo-router';
import { useMemo, useState } from 'react';
import { Animated, useWindowDimensions } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';

import { useReducedMotion } from 'react-native-reanimated';

import { useEventsTab } from '@/hooks/useEventsTab';

import { nativeGlass } from './glass';
import { feedback } from './haptics';
import { inAppHref } from './nav';
import { swipeEnded, swipeStarted } from './swipeGuard';

// Left to right, as in the tab bar.
const ORDER = ['/', '/friends', '/map', '/events'];

// With Apple's own tab bar (iOS 26) the tabs cannot slide as pages. Instead the page
// follows the finger a little and fades, then the next tab opens. Vertical scrolling
// wins as soon as the finger moves up or down first.
// `allowed` as a number: only the top of the page, that many points high.
export function useTabSwipe(allowed: boolean | number = true) {
  const pathname = usePathname();
  const showEvents = useEventsTab();
  const { width } = useWindowDimensions();
  const calm = useReducedMotion();
  const [x] = useState(() => new Animated.Value(0));

  const gesture = useMemo(() => {
    const tabs = ORDER.filter((path) => showEvents || path !== '/events');
    const at = tabs.indexOf(pathname);
    const target = (dx: number) => tabs[at + (dx < 0 ? 1 : -1)];
    const pan = Gesture.Pan();
    if (typeof allowed === 'number') pan.hitSlop({ top: 0, height: allowed });
    return pan
      .enabled(nativeGlass && !!allowed && at >= 0)
      .runOnJS(true)
      .activeOffsetX([-16, 16])
      .failOffsetY([-14, 14])
      .onStart(swipeStarted)
      .onFinalize(swipeEnded)
      .onUpdate((e) => {
        if (calm) return;
        // Resistance at the outer ends, where there is no next tab.
        x.setValue(e.translationX * (target(e.translationX) ? 0.4 : 0.08));
      })
      .onEnd((e) => {
        const next = target(e.translationX);
        const far = Math.abs(e.translationX) > 70 || Math.abs(e.velocityX) > 550;
        if (next && far) {
          feedback('tick');
          if (calm) return router.navigate(inAppHref(next));
          Animated.timing(x, { toValue: (e.translationX < 0 ? -1 : 1) * width * 0.3, duration: 110, useNativeDriver: true })
            .start(() => {
              router.navigate(inAppHref(next));
              x.setValue(0);
            });
        } else {
          Animated.spring(x, { toValue: 0, friction: 7, tension: 90, useNativeDriver: true }).start();
        }
      });
  }, [allowed, calm, pathname, showEvents, width, x]);

  const style = {
    transform: [{ translateX: x }],
    opacity: x.interpolate({ inputRange: [-width, 0, width], outputRange: [0.4, 1, 0.4] }),
  };
  return { gesture, style };
}
