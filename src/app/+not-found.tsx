import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { EmptyView } from '@/components/StateViews';
import { TODAY } from '@/lib/nav';
import { layout, makeStyles } from '@/theme';

// A link from a banner or a message that leads nowhere.
export default function NotFoundScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <SafeAreaView style={styles.safe}>
      <EmptyView title={t('notFound.title')} />
      <Button title={t('notFound.home')} onPress={() => router.replace(TODAY)} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, justifyContent: 'center', padding: layout.screenPadding, backgroundColor: colors.bg },
}));
