import { Eye, Clock, Lock, Users } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { shareDelayHours } from '@/api/places';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { useOnboardingStore } from '@/store/onboarding';
import { makeStyles, spacing, useColors } from '@/theme';

// Asks once, during setup, whether friends may see where quests were done.
// Both answers look equally important: no pre-selection and no hidden "no".
export default function PlacesScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { goNext } = useOnboardingSteps();
  const setSharePlaces = useOnboardingStore((s) => s.setSharePlaces);
  const hours = shareDelayHours();

  function choose(share: boolean) {
    setSharePlaces(share);
    goNext('places');
  }

  const rows = [
    { icon: Eye, title: t('places.whatTitle'), text: t('places.what') },
    { icon: Users, title: t('places.whoTitle'), text: t('places.who') },
    { icon: Clock, title: t('places.whenTitle'), text: t('places.when', { hours }) },
    { icon: Lock, title: t('places.offTitle'), text: t('places.off') },
  ];

  return (
    <OnboardingLayout
      step="places"
      title={t('places.title')}
      subtitle={t('places.subtitle')}
      footer={
        <>
          <Button title={t('places.yes')} onPress={() => choose(true)} />
          <Button title={t('places.no')} variant="secondary" onPress={() => choose(false)} />
        </>
      }
    >
      <View style={styles.list}>
        {rows.map(({ icon: Icon, title, text }) => (
          <View key={title} style={styles.row} accessible accessibilityLabel={`${title}. ${text}`}>
            <Icon size={22} color={colors.accent} />
            <View style={styles.text}>
              <AppText variant="bodyStrong">{title}</AppText>
              <AppText variant="secondary">{text}</AppText>
            </View>
          </View>
        ))}
      </View>
      <AppText variant="secondary">{t('places.note')}</AppText>
    </OnboardingLayout>
  );
}

const useStyles = makeStyles(() => ({
  list: { gap: spacing.lg, paddingVertical: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  text: { flex: 1, gap: 2 },
}));
