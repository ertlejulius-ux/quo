import { Lock, LockOpen, MapPin } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { useAppPicker } from '@/hooks/useAppPicker';
import { dropDraft, total } from '@/lib/lock/phone';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { lockSupported, saveChosenApps } from '@/store/lock';
import { useOnboardingStore } from '@/store/onboarding';
import { makeStyles, spacing, useColors } from '@/theme';

// Offers the app lock. "No" is one tap, just like "yes". The chosen apps close at the end
// of the sign-up (see terms.tsx), not before someone can do a quest.
export default function LockScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { goNext } = useOnboardingSteps();
  const minutes = useOnboardingStore((s) => s.minutes);
  const setLockWanted = useOnboardingStore((s) => s.setLockWanted);
  const choose = (wanted: boolean) => { setLockWanted(wanted); goNext('lock'); };
  const { pick, picker, asking } = useAppPicker(({ count }) => {
    if (!total(count)) return dropDraft(); // nothing ticked: stay here
    void saveChosenApps().then(() => choose(true), () => choose(false));
  });

  const rows = [
    { icon: Lock, text: t('onboarding.lock.closed') },
    { icon: MapPin, text: t('onboarding.lock.out') },
    { icon: LockOpen, text: minutes ? t('onboarding.lock.open', { count: minutes }) : t('onboarding.lock.openZero') },
  ];
  return (
    <OnboardingLayout
      step="lock"
      title={t('onboarding.lock.title')}
      subtitle={t('onboarding.lock.subtitle')}
      footer={
        lockSupported ? (
          <>
            <Button title={t('onboarding.lock.yes')} onPress={() => void pick()} loading={asking} />
            <Button title={t('onboarding.lock.no')} variant="secondary" onPress={() => choose(false)} disabled={asking} />
          </>
        ) : <Button title={t('common.continue')} onPress={() => choose(false)} />
      }
    >
      <View style={styles.list}>
        {rows.map(({ icon: Icon, text }) => (
          <View key={text} style={styles.row}>
            <View style={styles.icon}><Icon size={22} color={colors.accent} /></View>
            <AppText variant="body" style={styles.text}>{text}</AppText>
          </View>
        ))}
      </View>
      {lockSupported ? picker : <AppText variant="secondary">{t('lock.none')}</AppText>}
    </OnboardingLayout>
  );
}

const useStyles = makeStyles((colors) => ({
  list: { gap: spacing.lg, paddingVertical: spacing.md },
  row: { flexDirection: 'row', gap: spacing.lg, alignItems: 'center' },
  icon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
}));
