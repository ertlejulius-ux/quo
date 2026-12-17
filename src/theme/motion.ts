import { FadeIn, FadeInDown, ReduceMotion, ZoomIn } from 'react-native-reanimated';

// Gentle entrance animations. `ReduceMotion.System` turns them off when the
// user enabled "Reduce motion" in the phone settings.
export const motion = {
  cardIn: (index = 0) =>
    FadeInDown.duration(320)
      .delay(index * 60)
      .springify()
      .damping(18)
      .reduceMotion(ReduceMotion.System),
  fadeIn: FadeIn.duration(250).reduceMotion(ReduceMotion.System),
  pop: ZoomIn.duration(380).springify().damping(12).reduceMotion(ReduceMotion.System),
};
