import Svg, { Path } from 'react-native-svg';

type Props = { size?: number; color: string; filled?: boolean };

// The flame as a drawn control: an outline when not given, filled when given.
// The fill is only part of the state; the screen reader gets it from the control itself.
export function FlameIcon({ size = 24, color, filled = false }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path
        d="M12 2.8c.5 3 2.2 4.2 3.8 6 1.5 1.7 2.7 3.3 2.7 6a6.5 6.5 0 0 1-13 0c0-2.2 1-3.8 2.3-5 .3 1.2 1 2 1.8 2.3-.2-3.6.8-6.7 2.4-9.3Z"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </Svg>
  );
}
