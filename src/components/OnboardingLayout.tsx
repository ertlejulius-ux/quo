import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { type OnboardingStep, useOnboardingSteps } from '@/lib/onboardingSteps';
import { layout, makeStyles, motion, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { ProgressBar } from './ProgressBar';

type Props = {
  step: OnboardingStep;
  title: string;
  subtitle?: string;
  children?: ReactNode;
  footer: ReactNode; // the main button(s), pinned to the bottom
};

// Same layout for every onboarding step: back arrow, one progress bar that grows
// from step to step, one question, one button.
export function OnboardingLayout({ step, title, subtitle, children, footer }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { indexOf, total } = useOnboardingSteps();
  const position = Math.max(0, indexOf(step));
  const canGoBack = position > 0 && router.canGoBack();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <View style={styles.back}>
            {canGoBack ? (
              <IconButton
                icon={<ChevronLeft size={26} color={colors.text} />}
                onPress={() => router.back()}
                accessibilityLabel={t('common.back')}
              />
            ) : null}
          </View>
          <View style={styles.progress}>
            <ProgressBar
              value={(position + 1) / total}
              from={position / total}
              duration={450}
              height={4}
              accessibilityLabel={t('onboarding.stepOf', { step: position + 1, total })}
            />
          </View>
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Animated.View entering={motion.cardIn(0)} style={styles.titleBlock}>
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
            {subtitle ? <AppText variant="secondary">{subtitle}</AppText> : null}
          </Animated.View>
          <Animated.View entering={motion.cardIn(1)} style={styles.body}>
            {children}
          </Animated.View>
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
  },
  back: { width: layout.minTouchSize, height: layout.minTouchSize },
  progress: { flex: 1, paddingRight: spacing.md },
  content: {
    padding: layout.screenPadding,
    paddingTop: spacing.xxl,
    gap: spacing.xl,
  },
  titleBlock: { gap: spacing.sm },
  body: { gap: spacing.md },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
}));
