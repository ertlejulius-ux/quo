import { useMemo } from 'react';
import { Text, type TextProps } from 'react-native';

import { getTextStyles, type TextVariant, useColors } from '@/theme';

type Props = TextProps & {
  variant?: TextVariant;
};

// Use <AppText> instead of <Text>, so every text has the right font and color.
// System font size settings are respected; above 1.8x we stop growing so layouts don't break.
export function AppText({ variant = 'body', style, maxFontSizeMultiplier = 1.8, ...rest }: Props) {
  const colors = useColors();
  const textStyles = useMemo(() => getTextStyles(colors), [colors]);
  return (
    <Text
      {...rest}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[textStyles[variant], style]}
    />
  );
}
