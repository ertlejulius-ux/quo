import Svg, { Circle, Path } from 'react-native-svg';

import { useColors } from '@/theme';

// Abstract sun and hills for the welcome screen. Decorative only.
export function SunHills({ width = 320 }: { width?: number }) {
  const colors = useColors();
  const height = width * 0.75;
  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 320 240"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Circle cx="200" cy="96" r="52" fill={colors.warm} />
      <Path d="M0 190 C 60 130, 130 130, 190 180 S 290 220, 320 170 L 320 240 L 0 240 Z" fill={colors.accent} />
      <Path d="M0 215 C 80 170, 170 190, 230 215 S 300 230, 320 220 L 320 240 L 0 240 Z" fill={colors.tint} opacity={0.9} />
    </Svg>
  );
}
