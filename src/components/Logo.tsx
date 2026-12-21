import Svg, { Path } from 'react-native-svg';
import { useColors } from '@/theme';

export function Logo({ size = 28, color }: { size?: number; color?: string }) {
  const colors = useColors();
  const width = Math.min(size * 2.45, 280);
  return (
    <Svg accessible accessibilityLabel="Quo" width={width} height={width * 43 / 82} viewBox="0 0 82 43">
      <Path fill="none" stroke={color ?? colors.accent} strokeWidth={6} strokeLinecap="round"
        d="M24 9v30M24 19a10 10 0 1 1-20 0 10 10 0 1 1 20 0M33 9v12c0 12 19 11 19 0V9m0 0v21M78 19a10 10 0 1 1-20 0 10 10 0 1 1 20 0" />
    </Svg>
  );
}
