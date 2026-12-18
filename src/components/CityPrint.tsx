import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import type { CityId } from '@/api/types';
import { useColors } from '@/theme';

// Two-colour city prints. The waterline meets the dark paper below.
export function CityPrint({ city }: { city: CityId }) {
  const { accentDeep: ink, onDeep: paper, warm: sun, onDeepMuted: sky } = useColors();
  const isGraz = city === 'graz';
  return (
    <View style={{ width: '100%', aspectRatio: 360 / 110 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 360 110">
        <Rect width={360} height={110} fill={sky} />
        <Circle cx={isGraz ? 102 : 244} cy={48} r={32} fill={sun} />
        <Path d="M0 56Q48 28 102 59T219 57Q296 31 360 50V110H0Z" fill={ink} opacity={0.19} />
        <Path d="M0 74L28 63L45 66L61 56L95 71L126 58L154 68Q231 40 270 68L317 53L360 64V110H0Z" fill={ink} opacity={0.32} />
        {isGraz ? (
          <G fill={ink}>
            <Path d="M0 90Q84 98 144 66L192 47L239 46L308 79L360 84V110H0Z" />
            <Path d="M192 55V31H188L194 26L199 21L202 10L207 20L219 20L222 10L226 23L234 31H230V55Z" />
            <Path d="M188 32H234M193 48H229" stroke={paper} strokeWidth={1.6} />
            <Circle cx={211} cy={40} r={6} fill={paper} />
            <Path d="M211 35V40L215 42" stroke={ink} strokeWidth={1.4} fill="none" />
            <Path d="M35 92Q27 64 58 67L53 60L60 57L65 67L79 66L77 58L84 57L88 67Q119 68 123 94Z" />
            <Path d="M135 82L171 68H197L227 56M154 85L193 74H221L255 65" stroke={paper} strokeWidth={1.2} fill="none" />
          </G>
        ) : (
          <G fill={ink}>
            <Path d="M0 89V62L17 51L34 62V72H56V57H71L84 44L119 62L125 43L130 12L135 42L143 67H159V75H181V59Q183 46 194 43L196 34L198 43Q210 47 211 59V74H228V90Z" />
            <Path d="M75 60L85 50L99 60L109 55L120 63M126 64L130 49L134 64M179 60H212" stroke={paper} strokeWidth={1.6} fill="none" />
            <G stroke={ink} fill="none">
              <Circle cx={289} cy={51} r={35} strokeWidth={2} />
              <Circle cx={289} cy={51} r={31} />
              <Path d="M271 91L289 51L307 91" strokeWidth={4} />
              {Array.from({ length: 12 }, (_, i) => (
                <G key={i} rotation={i * 30} origin="289, 51">
                  <Path d="M289 51V17" />
                  <Rect x={285} y={13} width={8} height={6} rx={1} fill={ink} />
                </G>
              ))}
            </G>
          </G>
        )}
        <Path d="M0 83L43 86L74 79L109 87H236L255 82L308 85L338 68L360 74V110H0Z" fill={ink} />
        <Path d="M9 96H82M46 101H132M154 94H252M244 101H295M305 92H347" stroke={sky} opacity={0.65} />
      </Svg>
    </View>
  );
}
