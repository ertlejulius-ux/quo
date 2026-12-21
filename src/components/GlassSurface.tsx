import { GlassView } from 'expo-glass-effect';
import { StyleSheet } from 'react-native';

import { useScheme } from '@/theme';

// Decorative layer only. The enclosing control owns gestures and accessibility.
export function GlassSurface({ radius, tint }: { radius: number; tint?: string }) {
  const scheme = useScheme();
  return <GlassView pointerEvents="none" accessible={false} colorScheme={scheme}
    glassEffectStyle="regular" tintColor={tint}
    style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />;
}
