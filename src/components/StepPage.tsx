import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { layout, makeStyles, spacing } from '@/theme';

import { AppText } from './AppText';

// One question on a page: title, a sentence, the answer in the middle, buttons at the bottom.
export function StepPage({ title, text, children, footer }: { title: string; text: string; children: ReactNode; footer: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.page}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        <View style={styles.titles}>
          <AppText variant="title" accessibilityRole="header">{title}</AppText>
          <AppText variant="body">{text}</AppText>
        </View>
        <View style={styles.body}>{children}</View>
      </ScrollView>
      <View style={styles.footer}>{footer}</View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  flex: { flex: 1 },
  page: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  content: { flexGrow: 1, paddingHorizontal: layout.screenPadding, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.xl },
  titles: { gap: spacing.sm },
  body: { flex: 1, justifyContent: 'center', gap: spacing.xl },
  footer: { paddingHorizontal: layout.screenPadding, paddingVertical: spacing.md, gap: spacing.sm },
}));
