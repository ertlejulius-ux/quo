import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

// Title + close button for screens that open as a modal.
export function ModalHeader({ title }: { title: string }) {
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <AppText variant="heading" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      <IconButton
        icon={<X size={24} color={colors.text} />}
        onPress={() => router.back()}
        accessibilityLabel={t('common.close')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  title: {
    flex: 1,
  },
});
