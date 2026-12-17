import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Tone = 'clay' | 'olive' | 'outline' | 'dark';

const tones: Record<Tone, { bg: string; fg: string; border: string }> = {
  clay: { bg: colors.clayLight, fg: colors.ink, border: colors.clayLight },
  olive: { bg: colors.olive, fg: colors.paper, border: colors.olive },
  outline: { bg: 'transparent', fg: colors.ink, border: colors.line },
  dark: { bg: 'rgba(244,238,228,0.12)', fg: colors.sand, border: 'transparent' },
};

type Props = { label: string; tone?: Tone; icon?: ReactNode };

export function Chip({ label, tone = 'clay', icon }: Props) {
  const t = tones[tone];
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
