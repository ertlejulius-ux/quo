import Svg, { Rect } from 'react-native-svg';

type Props = { size?: number; color: string };

// Line version of the opening: four corner cells as outlines. Used where an icon
// is needed (list rows, badges, map header) and the filled brand mark is too heavy.
export function RevealIcon({ size = 24, color }: Props) {
  const s = { fill: 'none', stroke: color, strokeWidth: 1.8, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Rect x={3} y={3} width={7} height={7} rx={2} {...s} />
      <Rect x={14} y={3} width={7} height={7} rx={2} {...s} />
      <Rect x={3} y={14} width={7} height={7} rx={2} {...s} />
      <Rect x={14} y={14} width={7} height={7} rx={2} {...s} />
    </Svg>
  );
}
