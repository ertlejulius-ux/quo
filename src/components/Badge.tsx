import { View } from 'react-native';
import Svg, { Path, Polygon, Rect, Circle } from 'react-native-svg';

import { useColors } from '@/theme';

import { BADGE_ICONS } from './BadgeIcon';
import { FlameIcon, RevealIcon } from './marks';

type Silhouette = 'arch' | 'cell' | 'circle' | 'hex' | 'diamond';

// Badges come in five silhouettes, one per kind of achievement, so you can tell
// them apart without colour: arch = streaks, cell = places, circle = friends,
// hexagon = quests, diamond = levels. Earned = solid, locked = dashed outline.
const SILHOUETTE: Record<string, Silhouette> = {
  flame: 'arch', zap: 'arch', sun: 'arch', moon: 'arch', coffee: 'arch',
  map: 'cell', compass: 'cell', route: 'cell', footprints: 'cell', mountain: 'cell', trees: 'cell', landmark: 'cell',
  users: 'circle', handshake: 'circle', heart: 'circle', gift: 'circle', 'message-circle': 'circle',
  camera: 'hex', target: 'hex', star: 'hex', sparkles: 'hex',
  crown: 'diamond', trophy: 'diamond', award: 'diamond', medal: 'diamond', rocket: 'diamond',
};

export function badgeSilhouette(icon: string): Silhouette {
  return SILHOUETTE[icon] ?? 'hex';
}

type Props = { icon: string; earned: boolean; size?: number };

export function Badge({ icon, earned, size = 56 }: Props) {
  const colors = useColors();
  const shape = badgeSilhouette(icon);
  const fill = earned ? colors.accent : 'none';
  const stroke = earned ? colors.accent : colors.muted;
  const ink = earned ? colors.onAccent : colors.muted;
  const common = {
    fill,
    stroke,
    strokeWidth: 2,
    strokeLinejoin: 'round' as const,
    strokeDasharray: earned ? undefined : '4 4',
  };
  const glyphSize = size * 0.42;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessible={false}>
      <Svg width={size} height={size} viewBox="0 0 48 48" style={{ position: 'absolute' }}>
        {shape === 'circle' ? <Circle cx={24} cy={24} r={21} {...common} /> : null}
        {shape === 'cell' ? <Rect x={4} y={4} width={40} height={40} rx={12} {...common} /> : null}
        {shape === 'hex' ? <Polygon points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5" {...common} /> : null}
        {shape === 'diamond' ? <Polygon points="24,3 45,24 24,45 3,24" {...common} /> : null}
        {shape === 'arch' ? <Path d="M8 44V24C8 12 14.5 4 24 4s16 8 16 20v20z" {...common} /> : null}
      </Svg>
      <Glyph icon={icon} size={glyphSize} color={ink} />
    </View>
  );
}

function Glyph({ icon, size, color }: { icon: string; size: number; color: string }) {
  if (icon === 'flame') return <FlameIcon size={size} color={color} />;
  if (icon === 'map' || icon === 'compass') return <RevealIcon size={size} color={color} />;
  const Icon = BADGE_ICONS[icon];
  return Icon ? <Icon size={size} color={color} strokeWidth={1.8} /> : null;
}
