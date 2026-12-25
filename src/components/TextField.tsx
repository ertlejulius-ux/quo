import { GlassSurface } from './GlassSurface';
import { forwardRef } from 'react';
import { TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { fonts, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';

type Props = TextInputProps & {
  label: string;
  hint?: string;
  error?: string | null;
  hideLabel?: boolean; // the label is only read out, for a field whose place says enough
};

export const TextField = forwardRef<TextInputInstance, Props>(function TextField(
  { label, hint, error, hideLabel, style, ...rest },
  ref,
) {
  const styles = useStyles();
  const glass = false; // inputs are content, not floating controls
  const colors = useColors();
  return (
    <View style={styles.wrapper}>
      {hideLabel ? null : <AppText variant="label">{label}</AppText>}
      <View>
        {glass && <GlassSurface radius={radius.button} />}
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.muted}
        maxFontSizeMultiplier={2}
        {...rest}
        style={[styles.input, glass && { backgroundColor: 'transparent', borderColor: 'transparent' }, error ? styles.inputError : null, style]}
      />
      </View>
      {error ? (
        <AppText variant="secondary" style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="secondary">{hint}</AppText>
      ) : null}
    </View>
  );
});

const useStyles = makeStyles((colors) => ({
  wrapper: {
    gap: spacing.xs,
  },
  input: {
    minHeight: 52,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.text,
  },
  inputError: {
    borderColor: colors.warm,
  },
  error: {
    color: colors.warm,
  },
}));
