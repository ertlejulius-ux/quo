import { router } from 'expo-router';
import { ArrowLeft, Plus } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from '../AppText';
import { IconButton } from '../IconButton';

type Props = {
  title: string;
  children: ReactNode;
  onAdd?: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
};

// Layout of every admin page: back, title, optional "+" and pull to refresh.
export function AdminScreen({ title, children, onAdd, refreshing, onRefresh }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <IconButton
          icon={<ArrowLeft size={24} color={colors.text} />}
          onPress={() => router.back()}
          accessibilityLabel={t('common.back')}
        />
        <AppText variant="heading" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
        {onAdd ? (
          <IconButton icon={<Plus size={24} color={colors.text} />} onPress={onAdd} accessibilityLabel={t('admin.add')} />
        ) : null}
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.text} colors={[colors.text]} />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding - spacing.sm,
    paddingVertical: spacing.sm,
  },
  title: { flex: 1 },
  content: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xxxl, gap: spacing.md },
}));
