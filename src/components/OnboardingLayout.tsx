import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { signOut } from '@/lib/auth';
import { type OnboardingStep, onboardingSteps } from '@/lib/onboardingSteps';
import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { Pressable } from './Pressable';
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
  const { indexOf, total } = onboardingSteps;
  const position = Math.max(0, indexOf(step));
  // From the city there is nothing to go back to: the age is set once.
  const canGoBack = position > indexOf('city') && router.canGoBack();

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
              height={4}
              accessibilityLabel={t('onboarding.stepOf', { step: position + 1, total })}
            />
          </View>
          {/* Signed in with the wrong account: there has to be a way out. */}
          <Pressable accessibilityRole="button" onPress={() => void signOut()} style={styles.out}>
            <AppText variant="secondary">{t('settings.signOut')}</AppText>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.titleBlock}>
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
            {subtitle ? <AppText variant="secondary">{subtitle}</AppText> : null}
          </View>
          <View style={styles.body}>
            {children}
          </View>
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
  },
  back: { width: layout.minTouchSize, height: layout.minTouchSize },
  progress: { flex: 1 },
  out: { minHeight: layout.minTouchSize, justifyContent: 'center', paddingHorizontal: spacing.sm },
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
