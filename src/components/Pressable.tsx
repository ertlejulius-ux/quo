import type { ComponentProps } from 'react';
import { Pressable as RNPressable, type GestureResponderEvent } from 'react-native';

import { isSwiping } from '@/lib/swipeGuard';

// Same as React Native's Pressable, but a tap that is really the end of a page swipe is ignored.
export function Pressable({ onPress, onLongPress, ...rest }: ComponentProps<typeof RNPressable>) {
  return (
    <RNPressable
      {...rest}
      onPress={onPress ? (e: GestureResponderEvent) => { if (!isSwiping()) onPress(e); } : undefined}
      onLongPress={onLongPress ? (e: GestureResponderEvent) => { if (!isSwiping()) onLongPress(e); } : undefined}
    />
  );
}
