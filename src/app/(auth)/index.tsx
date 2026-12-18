import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { SunHills } from '@/components/SunHills';
import { layout, makeStyles, motion, spacing, useColors } from '@/theme';

// Welcome screen: dark olive, big type, sun and hills.
export default function WelcomeScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <View style={styles.top}>
        <Logo color={colors.onDeep} />
      </View>
      <Animated.View entering={motion.fadeIn} style={styles.illustration}>
        <SunHills width={Math.min(width - layout.screenPadding * 2, 380)} />
      </Animated.View>
      <View style={styles.bottom}>
        <AppText variant="display" accessibilityRole="header" style={styles.headline}>
          {t('welcome.headline')}
        </AppText>
        <AppText variant="body" style={styles.text}>
          {t('welcome.text')}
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
  top: {
    paddingTop: spacing.lg,
  },
  illustration: {
    flex: 1,
    alignItems: 'center',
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
