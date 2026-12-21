import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { posterText } from '@/lib/tierColors';
import { fonts, makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { RevealMark } from './marks';

// The poster is the app's one big surface: the quest of the day, the roll and an event all
// use it, so they share size, corners, chip, mark, headline and fact pills.

// Same height everywhere: about 42 % of the screen, between 260 and 460 points.
export const posterMinHeight = (screenHeight: number) => Math.min(460, Math.max(260, screenHeight * 0.42));

export function PosterFrame({ color, style, children, minHeight }: { color: string; style?: ViewStyle; children: ReactNode; minHeight?: number }) {
  const styles = useStyles();
  return (
    <View style={[styles.frame, { backgroundColor: color, minHeight }, style]}>
      <View style={styles.mark} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <RevealMark size={260} color={posterText.strong} simple={false} />
      </View>
      {children}
    </View>
  );
}

export function PosterChip({ label }: { label: string }) {
  const styles = useStyles();
  return (
    <View style={styles.chip}>
      <AppText variant="label" style={styles.chipText}>{label}</AppText>
    </View>
  );
}

export function PosterFact({ icon, text }: { icon?: ReactNode; text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.fact}>
      {icon ?? null}
      <AppText variant="label" style={styles.factText} numberOfLines={1}>{text}</AppText>
    </View>
  );
}

export const usePosterStyles = makeStyles(() => ({
  headline: { fontFamily: fonts.headingBold, color: posterText.strong, fontSize: 34, lineHeight: 38, letterSpacing: -1 },
  description: { color: posterText.soft, fontSize: 16, lineHeight: 23 },
  soft: { color: posterText.soft },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
}));

const useStyles = makeStyles(() => ({
  frame: { flex: 1, maxHeight: 560, borderRadius: radius.poster, padding: spacing.xl, justifyContent: 'space-between', overflow: 'hidden', gap: spacing.lg },
  mark: { position: 'absolute', top: -40, right: -56, opacity: 0.1 },
  chip: { alignSelf: 'flex-start', backgroundColor: posterText.strong, borderRadius: radius.chip, paddingHorizontal: spacing.md, minHeight: 24, justifyContent: 'center' },
  chipText: { color: posterText.ink },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, minHeight: 30, borderRadius: radius.pill, borderWidth: 1, borderColor: posterText.line, maxWidth: '100%' },
  factText: { color: posterText.strong, flexShrink: 1 },
}));
