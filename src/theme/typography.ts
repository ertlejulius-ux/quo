import { Platform, type TextStyle } from 'react-native';
import type { Colors } from './colors';

const regular = Platform.OS === 'ios' ? 'HelveticaNeue' : 'sans-serif';
const medium = Platform.OS === 'ios' ? 'HelveticaNeue-Medium' : 'sans-serif-medium';
export const fonts = {
  body: regular, bodyMedium: medium, bodySemiBold: medium,
  bodyBold: medium, heading: medium, headingBold: medium,
} as const;

export function getTextStyles(colors: Colors) {
  return {
    display: { fontFamily: fonts.headingBold, fontSize: 31, lineHeight: 36, letterSpacing: -0.75, color: colors.text },
    title: { fontFamily: fonts.headingBold, fontSize: 27, lineHeight: 33, letterSpacing: -0.6, color: colors.text },
    heading: { fontFamily: fonts.heading, fontSize: 19, lineHeight: 24, letterSpacing: -0.5, color: colors.text },
    body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.text },
    bodyStrong: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 24, color: colors.text },
    secondary: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
    label: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 17, color: colors.muted },
  } satisfies Record<string, TextStyle>;
}

export type TextVariant = keyof ReturnType<typeof getTextStyles>;
