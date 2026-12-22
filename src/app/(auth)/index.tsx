import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { feedHours } from '@/api/places';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { layout, makeStyles, spacing, useColors } from '@/theme';

export default function WelcomeScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <View style={styles.wordmark}>
        <Logo size={Math.min(width * 0.3, 112)} color={colors.onDeep} />
      </View>
      <View style={styles.bottom}>
        <AppText variant="display" accessibilityRole="header" style={styles.headline}>
          {t('welcome.headline')}
        </AppText>
        <AppText variant="body" style={styles.text}>
          {t('welcome.text', { hours: feedHours() })}
        </AppText>
        <Button
          title={t('welcome.start')}
          variant="light"
          onPress={() => router.push('/sign-in')}
          style={styles.button}
        />
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: {
    flex: 1,
    backgroundColor: colors.accentDeep,
    paddingHorizontal: layout.screenPadding,
  },
  wordmark: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  bottom: {
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  headline: {
    color: colors.onDeep,
  },
  text: {
    color: colors.onDeepMuted,
  },
  button: {
    marginTop: spacing.md,
  },
}));
