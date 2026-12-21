import type { ReactNode } from 'react';
import { View } from 'react-native';

import { makeStyles, spacing } from '@/theme';

import { AppText } from './AppText';

// The one way a section is titled on every tab: a small muted label, optional note on the right.
export function SectionLabel({ title, aside }: { title: string; aside?: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <AppText variant="label" style={styles.text} accessibilityRole="header">{title}</AppText>
      {typeof aside === 'string' ? <AppText variant="label" style={styles.text}>{aside}</AppText> : aside ?? null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, minHeight: 20 },
  text: { color: c.muted },
}));
