import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { layout, makeStyles, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

// Shown when a screen crashes. Uses nothing that needs the network or the app's providers.
export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  useEffect(() => {
    SplashScreen.hide();
    if (__DEV__) console.warn(error);
  }, [error]);
  return (
    <View style={styles.page}>
      <AppText variant="title" style={styles.center} accessibilityRole="header">{t('crash.title')}</AppText>
      <AppText variant="secondary" style={styles.center}>{t('crash.text')}</AppText>
      <Button title={t('crash.reload')} onPress={() => void retry()} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { flex: 1, justifyContent: 'center', gap: spacing.lg, padding: layout.screenPadding, backgroundColor: colors.bg },
  center: { textAlign: 'center' },
}));
