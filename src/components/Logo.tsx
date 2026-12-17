import { colors, fonts } from '@/theme';

import { AppText } from './AppText';

// The "quo" word mark: lowercase, Space Grotesk 700.
export function Logo({ size = 28, color = colors.ink }: { size?: number; color?: string }) {
  return (
    <AppText
      accessibilityRole="header"
      accessibilityLabel="Quo"
      style={{ fontFamily: fonts.headingBold, fontSize: size, lineHeight: size * 1.15, color, letterSpacing: -0.5 }}
    >
      quo
    </AppText>
  );
}
