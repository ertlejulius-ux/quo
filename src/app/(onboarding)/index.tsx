import { useQueryClient } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { setBirthdate } from '@/api/profile';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { TextField } from '@/components/TextField';
import { useMyProfile } from '@/hooks/queries';
import { toIsoDate } from '@/lib/date';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { errorMessage } from '@/lib/errors';
import { queryKeys } from '@/lib/queryClient';
import { makeStyles, spacing } from '@/theme';

// Age check (minimum age 18). The database decides and remembers the result.
export default function AgeScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { goNext } = useOnboardingSteps();
  const profile = useMyProfile();
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const monthRef = useRef<TextInputInstance>(null);
  const yearRef = useRef<TextInputInstance>(null);

  // Birthdate already confirmed earlier: continue with the next step.
  if (profile.data?.birthdate) return <Redirect href="/courage" />;

  const iso = toIsoDate(day, month, year);

  async function onContinue() {
    if (!iso) {
      setError(t('age.invalid'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await setBirthdate(iso);
      // Reloading the profile lets the root layout show the "blocked" screen if under 18.
      await queryClient.invalidateQueries({ queryKey: queryKeys.myProfile });
      if (result === 'ok') goNext('age');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <OnboardingLayout
      step="age"
      title={t('age.title')}
      subtitle={t('age.subtitle')}
      footer={
        <Button
          title={t('common.continue')}
          onPress={onContinue}
          loading={busy}
          disabled={!day || !month || year.length !== 4}
        />
      }
    >
      <View style={styles.row}>
        <View style={styles.small}>
          <TextField
            label={t('age.day')}
            placeholder={t('age.dayPlaceholder')}
            value={day}
            onChangeText={(v) => {
              const clean = v.replace(/\D/g, '');
              setDay(clean);
              if (clean.length === 2) monthRef.current?.focus();
            }}
            keyboardType="number-pad"
            maxLength={2}
            autoComplete="birthdate-day"
          />
        </View>
        <View style={styles.small}>
          <TextField
            ref={monthRef}
            label={t('age.month')}
            placeholder={t('age.monthPlaceholder')}
            value={month}
            onChangeText={(v) => {
              const clean = v.replace(/\D/g, '');
              setMonth(clean);
              if (clean.length === 2) yearRef.current?.focus();
            }}
            keyboardType="number-pad"
            maxLength={2}
            autoComplete="birthdate-month"
          />
        </View>
        <View style={styles.large}>
          <TextField
            ref={yearRef}
            label={t('age.year')}
            placeholder={t('age.yearPlaceholder')}
            value={year}
            onChangeText={(v) => setYear(v.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={4}
            autoComplete="birthdate-year"
          />
        </View>
      </View>
      {error ? (
        <AppText variant="secondary" accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </AppText>
      ) : null}
      <AppText variant="secondary">{t('age.privacy')}</AppText>
    </OnboardingLayout>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  small: { flex: 1 },
  large: { flex: 1.6 },
  error: { color: colors.warm },
}));
