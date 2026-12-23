import type { ReactNode } from 'react';
import { Modal, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

// Every sheet in the app: slides up, title left, close right, same margins.
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <AppText variant="title" accessibilityRole="header" style={styles.title} numberOfLines={2}>{title}</AppText>
          <IconButton icon={<X size={24} color={colors.text} />} accessibilityLabel={t('common.close')} onPress={onClose} />
        </View>
        {children}
      </SafeAreaView>
    </Modal>
  );
}

const useStyles = makeStyles((c) => ({
  sheet: { flex: 1, backgroundColor: c.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: layout.screenPadding, paddingVertical: spacing.md, gap: spacing.md },
  title: { flex: 1 },
}));
