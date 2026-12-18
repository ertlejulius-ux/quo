import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { type Colors, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';

type Tone = 'clay' | 'olive' | 'outline' | 'dark';

const getTones = (colors: Colors): Record<Tone, { bg: string; fg: string; border: string }> => ({
  clay: { bg: colors.tint, fg: colors.text, border: colors.tint },
  olive: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
  outline: { bg: 'transparent', fg: colors.text, border: colors.line },
  dark: { bg: 'rgba(255,255,255,0.14)', fg: colors.onDeep, border: 'transparent' },
});

type Props = { label: string; tone?: Tone; icon?: ReactNode };

export function Chip({ label, tone = 'clay', icon }: Props) {
  const colors = useColors();
  const t = getTones(colors)[tone];
  return (
    <View style={[styles.chip, { backgroundColor: t.bg, borderColor: t.border }]}>
      {icon}
      <AppText variant="label" style={{ color: t.fg }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
});
