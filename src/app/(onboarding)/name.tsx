import { useQueryClient } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { Alert, type TextInputInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { saveRules } from '@/api/choices';
import { completeOnboarding, isUsernameAvailable } from '@/api/profile';
import type { MyProfile } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { TextField } from '@/components/TextField';
import i18n from '@/i18n';
import { errorMessage } from '@/lib/errors';
import { queryKeys } from '@/lib/queryClient';
import { useOnboardingStore } from '@/store/onboarding';
import { useLinks } from '@/store/remote';
import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { makeStyles } from '@/theme';

const USERNAME_PATTERN = /^[a-z0-9_.]{3,20}$/;
// Everyone starts in the middle; "openness" can be changed under "your rules".
const START_LEVEL = 2;

// Last step: name, username and the terms. Then everything is sent in one go.
export default function NameScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const userId = useUserId();
  const queryClient = useQueryClient();
  const links = useLinks();
  const setAsked = useSettingsStore((s) => s.setAsked);
  const { cityId, interests, displayName, username, set, reset } = useOnboardingStore();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const second = useRef<TextInputInstance>(null);

  // Check the username while typing (with a short pause, to save requests).
  const wanted = username.trim().toLowerCase();
  const formatOk = USERNAME_PATTERN.test(wanted);
  const [checked, setChecked] = useState<{ name: string; free: boolean } | null>(null);
  useEffect(() => {
    if (!formatOk) return;
    let gone = false;
    const timer = setTimeout(async () => {
      try {
        const free = await isUsernameAvailable(wanted);
        if (!gone) setChecked({ name: wanted, free });
      } catch {
        // Unknown: the server checks again at the end.
      }
    }, 400);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [wanted, formatOk]);

  // Nothing chosen yet (the app was opened on this page).
  if (!cityId && !busy) return <Redirect href="/city" />;

  const known = checked?.name === wanted ? checked.free : null;
  const error = wanted && !formatOk ? t('profileSetup.usernameInvalid') : known === false ? t('profileSetup.usernameTaken') : null;
  const name = displayName.trim();
  const nameOk = /\p{L}/u.test(name);
  const ready = nameOk && formatOk && known !== false && accepted;

  async function onFinish() {
    if (!userId || !cityId) return;
    setBusy(true);
    setProblem(null);
    try {
      await completeOnboarding({
        username: wanted, displayName: name, courageLevel: START_LEVEL, cityId, language: i18n.language, acceptTerms: accepted,
      });
      if (interests.length) {
        const kept = await saveRules({ interests }).catch(() => saveRules({ interests })).then(() => true, () => false);
        if (!kept) Alert.alert(t('rules.notSaved'));
      } else {
        setAsked(userId, { interests: 1 }); // skipped once already
      }
      // The root layout sees the finished sign-up and opens the app. The server said yes, so
      // it counts even if loading the profile again fails right now.
      queryClient.setQueryData<MyProfile>(queryKeys.myProfile, (old) => old && {
        ...old, username: wanted, display_name: name, city_id: cityId, onboarding_completed_at: new Date().toISOString(),
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.myProfile });
      reset();
    } catch (e) {
      setProblem(errorMessage(e));
      setBusy(false);
    }
  }

  const link = (text: string, url: string) => (
    <AppText variant="secondary" style={styles.link} accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(url)}>{text}</AppText>
  );
  return (
    <OnboardingLayout
      step="name"
      title={t('onboarding.name.title')}
      subtitle={t('onboarding.name.subtitle')}
      footer={
        <>
          {problem ? <AppText variant="secondary" style={styles.error} accessibilityLiveRegion="polite">{problem}</AppText> : null}
          <Button title={t('profileSetup.finish')} onPress={onFinish} loading={busy} disabled={!ready} />
        </>
      }
    >
      <TextField
        label={t('profileSetup.displayName')}
        value={displayName}
        onChangeText={(v) => set({ displayName: v })}
        error={name && !nameOk ? t('profileSetup.nameInvalid') : null}
        maxLength={40}
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="next"
        onSubmitEditing={() => second.current?.focus()}
      />
      <TextField
        ref={second}
        label={t('profileSetup.username')}
        value={username}
        onChangeText={(v) => set({ username: v.toLowerCase().replace(/\s/g, '') })}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        hint={known ? t('profileSetup.usernameFree') : t('profileSetup.usernameHint')}
        error={error}
      />
      <Checkbox checked={accepted} onChange={setAccepted} accessibilityLabel={t('profileSetup.termsA11y')}>
        <AppText variant="secondary">
          {t('profileSetup.termsBefore')}{link(t('profileSetup.terms'), links.terms)}{t('profileSetup.termsMiddle')}
          {link(t('profileSetup.privacy'), links.privacy)}{t('profileSetup.termsAfter')}
        </AppText>
      </Checkbox>
    </OnboardingLayout>
  );
}

const useStyles = makeStyles((colors) => ({
  link: { color: colors.text, textDecorationLine: 'underline' },
  error: { color: colors.warm, textAlign: 'center' },
}));
