import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { signOut } from '@/lib/auth';
import { layout, makeStyles, spacing } from '@/theme';

// Shown when the user is under 18. No access to the app.
export default function BlockedScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Logo />
        <AppText variant="title" accessibilityRole="header">
          {t('blocked.title')}
        </AppText>
        <AppText variant="body">{t('blocked.text')}</AppText>
      </View>
      <Button title={t('settings.signOut')} variant="secondary" onPress={signOut} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
    padding: layout.screenPadding,
    justifyContent: 'space-between',
  },
  content: {
    gap: spacing.lg,
    marginTop: spacing.xxxl,
  },
}));
