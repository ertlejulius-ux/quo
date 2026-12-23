import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { goBack } from '@/lib/nav';

// Layout for screens you open from somewhere (settings etc.): back arrow + title.
export function SubScreen({ title, right, footer, children }: { title: string; right?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <IconButton
          icon={<ArrowLeft size={24} color={colors.text} />}
          onPress={() => goBack()}
          accessibilityLabel={t('common.back')}
        />
        <AppText variant="heading" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
        {right}
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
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
  footer: { paddingHorizontal: layout.screenPadding, paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.line, gap: spacing.sm },
  content: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
}));
