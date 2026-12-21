import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { errorMessage } from '@/lib/errors';
import { spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export function LoadingView({ label }: { label?: string }) {
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View style={styles.center} accessible accessibilityLabel={label ?? t('common.loading')}>
      <ActivityIndicator color={colors.text} />
    </View>
  );
}

export function ErrorView({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.center}>
      <AppText variant="body" style={styles.text}>
        {errorMessage(error)}
      </AppText>
      {onRetry ? <Button title={t('common.retry')} variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyView({ title, text }: { title: string; text?: string }) {
  return (
    <View style={styles.empty}>
      <AppText variant="heading" style={styles.text}>
        {title}
      </AppText>
      {text ? (
        <AppText variant="secondary" style={styles.text}>
          {text}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    minHeight: 200,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  empty: {
    flex: 1,
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  text: {
    textAlign: 'center',
  },
});
