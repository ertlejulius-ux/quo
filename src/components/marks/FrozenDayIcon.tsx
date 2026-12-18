import Svg, { Path, Rect } from 'react-native-svg';

type Props = { size?: number; color: string };

// A day that a streak freeze covered: a diamond (the week line's frozen shape)
// with a single clean crystal line through it.
export function FrozenDayIcon({ size = 24, color }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Rect
        x={5}
        y={5}
        width={14}
        height={14}
        rx={3}
        transform="rotate(45 12 12)"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path d="M12 8v8M8.5 10l7 4M15.5 10l-7 4" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}
