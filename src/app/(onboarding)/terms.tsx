import { useQueryClient } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { completeOnboarding } from '@/api/profile';
import { setPlaceSharing } from '@/api/places';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { saveAvatar } from '@/lib/avatar';
import { errorMessage } from '@/lib/errors';
import { queryKeys } from '@/lib/queryClient';
import { useInviteStore } from '@/store/invite';
import { useOnboardingStore } from '@/store/onboarding';
import { useFlag, useLinks } from '@/store/remote';
import { useUserId } from '@/store/session';
import { makeStyles, spacing } from '@/theme';
import i18n from '@/i18n';

// Last step: accept the terms, then everything is sent in one go.
export default function TermsScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const userId = useUserId();
  const queryClient = useQueryClient();
  const links = useLinks();
  const invitesEnabled = useFlag('invites');
  const setPendingCode = useInviteStore((s) => s.setPendingCode);
  const { courageLevel, cityId, displayName, username, avatarUri, inviteCode, acceptedTerms, setAcceptedTerms, sharePlaces } =
    useOnboardingStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Someone opened this step directly (e.g. after restarting the app): go back to what is missing.
  if (!courageLevel) return <Redirect href="/courage" />;
  if (!cityId) return <Redirect href="/city" />;
  if (!displayName.trim()) return <Redirect href="/name" />;
  if (!username) return <Redirect href="/username" />;
  if (sharePlaces === null) return <Redirect href="/places" />;

  async function onFinish() {
    if (!userId || !courageLevel || !cityId) return;
    setBusy(true);
    setError(null);
    try {
      if (avatarUri) {
        try {
          await saveAvatar(userId, avatarUri, null);
        } catch {
          // The avatar is optional: continue without it.
        }
      }
      // Redeemed automatically as soon as the app opens (see AppEffects).
      if (invitesEnabled && inviteCode.trim()) setPendingCode(inviteCode);
      await completeOnboarding({
        username: username.trim().toLowerCase(),
        displayName: displayName.trim(),
        courageLevel,
        cityId,
        language: i18n.language,
        acceptTerms: acceptedTerms,
      });
      // Recorded after the profile exists. If it fails the person can set it in the settings.
      await setPlaceSharing(sharePlaces === true).catch(() => {});
      // The root layout sees the finished onboarding and opens the app.
      await queryClient.invalidateQueries({ queryKey: queryKeys.myProfile });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <OnboardingLayout
      step="terms"
      title={t('onboarding.terms.title')}
      subtitle={t('onboarding.terms.subtitle')}
      footer={
        <>
          {error ? (
            <AppText variant="secondary" style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </AppText>
          ) : null}
          <Button title={t('profileSetup.finish')} onPress={onFinish} loading={busy} disabled={!acceptedTerms || busy} />
        </>
      }
    >
      <Checkbox checked={acceptedTerms} onChange={setAcceptedTerms} accessibilityLabel={t('profileSetup.termsA11y')}>
        <AppText variant="secondary">
          {t('profileSetup.termsBefore')}
          <AppText
            variant="secondary"
            style={styles.link}
            accessibilityRole="link"
            onPress={() => WebBrowser.openBrowserAsync(links.terms)}
          >
            {t('profileSetup.terms')}
          </AppText>
          {t('profileSetup.termsMiddle')}
          <AppText
            variant="secondary"
            style={styles.link}
            accessibilityRole="link"
            onPress={() => WebBrowser.openBrowserAsync(links.privacy)}
          >
            {t('profileSetup.privacy')}
          </AppText>
          {t('profileSetup.termsAfter')}
        </AppText>
      </Checkbox>
    </OnboardingLayout>
  );
}

const useStyles = makeStyles((colors) => ({
  link: { color: colors.text, textDecorationLine: 'underline' },
  error: { color: colors.warm, textAlign: 'center', marginBottom: spacing.sm },
}));
