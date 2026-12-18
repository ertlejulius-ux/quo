import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import type { TextStyle } from 'react-native';

import type { Colors } from './colors';

// The font files that are loaded once when the app starts (see src/app/_layout.tsx).
export const fontAssets = {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
};

// Names to use in styles. The name must match a key of `fontAssets`.
export const fonts = {
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
  heading: 'SpaceGrotesk_600SemiBold',
  headingBold: 'SpaceGrotesk_700Bold',
} as const;

// Ready-made text styles. Headings and numbers use Space Grotesk, everything else Inter.
export function getTextStyles(colors: Colors) {
  return {
    display: { fontFamily: fonts.headingBold, fontSize: 40, lineHeight: 44, color: colors.text },
    title: { fontFamily: fonts.headingBold, fontSize: 28, lineHeight: 34, color: colors.text },
    heading: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26, color: colors.text },
    body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.text },
    bodyStrong: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 24, color: colors.text },
    secondary: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
    label: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, color: colors.muted },
  } satisfies Record<string, TextStyle>;
}

export type TextVariant = keyof ReturnType<typeof getTextStyles>;
