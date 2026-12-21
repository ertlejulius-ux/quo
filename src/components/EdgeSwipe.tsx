import { useNavigation } from 'expo-router';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

// On a page whose middle is swiped for something else (the event cards), the outer edges still
// lead to the neighbour tabs, so the page never feels stuck.
export function EdgeSwipe({ previous, next }: { previous?: string; next?: string }) {
  const navigation = useNavigation();
  const go = (name?: string) => { if (name) navigation.navigate(name as never); };

  const edge = (side: 'left' | 'right') => Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX(side === 'left' ? 12 : -12)
    .failOffsetY([-20, 20])
    .onEnd((e) => {
      if (side === 'left' && (e.translationX > 50 || e.velocityX > 500)) go(previous);
      if (side === 'right' && (e.translationX < -50 || e.velocityX < -500)) go(next);
    });

  return (
    <>
      <GestureDetector gesture={edge('left')}>
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 28 }} />
      </GestureDetector>
      <GestureDetector gesture={edge('right')}>
        <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 28 }} />
      </GestureDetector>
    </>
  );
}
