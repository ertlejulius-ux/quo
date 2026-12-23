import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { goBack } from '@/lib/nav';

// Title + close button for screens that open as a modal.
export function ModalHeader({ title, right }: { title: string; right?: ReactNode }) {
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <AppText variant="heading" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      {right}
      <IconButton
        icon={<X size={24} color={colors.text} />}
        onPress={() => goBack()}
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
