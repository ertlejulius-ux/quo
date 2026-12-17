import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { colors, layout, spacing } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

// Layout for screens you open from somewhere (settings etc.): back arrow + title.
export function SubScreen({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <IconButton
          icon={<ArrowLeft size={24} color={colors.ink} />}
          onPress={() => router.back()}
          accessibilityLabel={t('common.back')}
        />
        <AppText variant="heading" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.sand },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding - spacing.sm,
    paddingVertical: spacing.sm,
  },
  title: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
});
