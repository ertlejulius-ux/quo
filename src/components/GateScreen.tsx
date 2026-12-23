import * as SplashScreen from 'expo-splash-screen';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Logo } from './Logo';

// Full screen that blocks the app: update required, maintenance, banned.
export function GateScreen({ title, text, children }: { title: string; text?: string | null; children?: ReactNode }) {
  const styles = useStyles();
  const colors = useColors();
  // These screens can be the first thing shown: the splash screen would stay on top of them.
  useEffect(() => {
    SplashScreen.hide();
  }, []);
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Logo color={colors.onDeep} />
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

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.accentDeep, padding: layout.screenPadding },
  content: { flex: 1, justifyContent: 'center', gap: spacing.lg },
  actions: { gap: spacing.sm, paddingBottom: spacing.lg },
  light: { color: colors.onDeep },
  soft: { color: colors.onDeepMuted },
}));
