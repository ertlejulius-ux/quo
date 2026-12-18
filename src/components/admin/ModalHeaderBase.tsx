import { X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { spacing, useColors } from '@/theme';

import { AppText } from '../AppText';
import { IconButton } from '../IconButton';

// Like ModalHeader, but closes through a callback (for <Modal>, not a route).
export function ModalHeaderBase({ title, onClose }: { title: string; onClose: () => void }) {
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <AppText variant="heading" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      <IconButton icon={<X size={24} color={colors.text} />} onPress={onClose} accessibilityLabel={t('common.close')} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
  title: { flex: 1 },
});
