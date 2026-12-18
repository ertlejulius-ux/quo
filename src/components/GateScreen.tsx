import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, layout, spacing } from '@/theme';

import { AppText } from './AppText';
import { Logo } from './Logo';

// Full screen that blocks the app: update required, maintenance, banned.
export function GateScreen({ title, text, children }: { title: string; text?: string | null; children?: ReactNode }) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Logo color={colors.sand} />
        <AppText variant="title" accessibilityRole="header" style={styles.light}>
          {title}
        </AppText>
        {text ? (
          <AppText variant="body" style={styles.soft}>
            {text}
          </AppText>
        ) : null}
      </View>
      <View style={styles.actions}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.oliveDark, padding: layout.screenPadding },
  content: { flex: 1, justifyContent: 'center', gap: spacing.lg },
  actions: { gap: spacing.sm, paddingBottom: spacing.lg },
  light: { color: colors.sand },
  soft: { color: colors.clayLight },
});
