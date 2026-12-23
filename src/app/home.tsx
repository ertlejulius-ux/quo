import { X } from 'lucide-react-native';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { HomeSetup } from '@/components/HomeSetup';
import { IconButton } from '@/components/IconButton';
import { goBack } from '@/lib/nav';
import { makeStyles, spacing, useColors } from '@/theme';

export default function HomeScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <IconButton icon={<X size={24} color={colors.text} />} onPress={goBack} accessibilityLabel={t('common.close')} />
      </View>
      <HomeSetup onDone={goBack} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  top: { paddingHorizontal: spacing.sm, flexDirection: 'row' },
}));
