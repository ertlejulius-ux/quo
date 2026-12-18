import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Camera } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';

import { completeOnboarding, isUsernameAvailable } from '@/api/profile';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { TextField } from '@/components/TextField';
import { pickAvatar, saveAvatar } from '@/lib/avatar';
import { errorMessage } from '@/lib/errors';
import { queryKeys } from '@/lib/queryClient';
import { useInviteStore } from '@/store/invite';
import { useOnboardingStore } from '@/store/onboarding';
import { useFlag, useLinks } from '@/store/remote';
import { useUserId } from '@/store/session';
import { makeStyles, radius, spacing, useColors } from '@/theme';
import i18n from '@/i18n';

const USERNAME_PATTERN = /^[a-z0-9_.]{3,20}$/;

export default function ProfileStepScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const userId = useUserId();
  const queryClient = useQueryClient();
  const courageLevel = useOnboardingStore((s) => s.courageLevel);
  const cityId = useOnboardingStore((s) => s.cityId);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const links = useLinks();
  const invitesEnabled = useFlag('invites');
  const pendingCode = useInviteStore((s) => s.pendingCode);
  const setPendingCode = useInviteStore((s) => s.setPendingCode);
  const [inviteCode, setInviteCode] = useState(pendingCode ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check the username while typing (with a short pause, to save requests).
  const normalized = username.trim().toLowerCase();
  const formatOk = USERNAME_PATTERN.test(normalized);
  const [checked, setChecked] = useState<{ name: string; free: boolean } | null>(null);
  useEffect(() => {
    if (!formatOk) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const free = await isUsernameAvailable(normalized);
        if (!cancelled) setChecked({ name: normalized, free });
      } catch {
        // ignore: we check again on the next change
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [normalized, formatOk]);

  const usernameState: 'idle' | 'checking' | 'free' | 'taken' | 'invalid' = !normalized
    ? 'idle'
    : !formatOk
      ? 'invalid'
      : checked?.name !== normalized
        ? 'checking'
        : checked.free
          ? 'free'
          : 'taken';

  // Someone opened this step directly without the earlier choices.
  if (!courageLevel) return <Redirect href="/courage" />;
  if (!cityId) return <Redirect href="/city" />;

  const canSubmit =
    displayName.trim().length > 0 && usernameState === 'free' && accepted && !busy;

  async function onChooseAvatar() {
    const uri = await pickAvatar();
    if (uri) setAvatarUri(uri);
  }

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
        acceptTerms: accepted,
      });
      // The root layout sees the finished onboarding and opens the app.
      await queryClient.invalidateQueries({ queryKey: queryKeys.myProfile });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  const usernameMessage =
    usernameState === 'taken'
      ? t('profileSetup.usernameTaken')
      : usernameState === 'invalid'
        ? t('profileSetup.usernameInvalid')
        : null;

  return (
    <OnboardingLayout
      step={4}
      totalSteps={4}
      title={t('profileSetup.title')}
      subtitle={t('profileSetup.subtitle')}
      footer={
        <>
          {error ? (
            <AppText variant="secondary" style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </AppText>
          ) : null}
          <Button title={t('profileSetup.finish')} onPress={onFinish} loading={busy} disabled={!canSubmit} />
        </>
      }
    >
      <Pressable
        onPress={onChooseAvatar}
        accessibilityRole="button"
        accessibilityLabel={t('profileSetup.avatar')}
        style={styles.avatar}
      >
        {avatarUri ? (
          <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
        ) : (
          <Camera size={28} color={colors.muted} />
        )}
      </Pressable>
      <AppText variant="label" style={styles.center}>
        {t('profileSetup.avatarOptional')}
      </AppText>

      <TextField
        label={t('profileSetup.displayName')}
        value={displayName}
        onChangeText={setDisplayName}
        maxLength={40}
        autoComplete="name"
        textContentType="name"
      />
      <TextField
        label={t('profileSetup.username')}
        value={username}
        onChangeText={(v) => setUsername(v.toLowerCase().replace(/\s/g, ''))}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        hint={usernameState === 'free' ? t('profileSetup.usernameFree') : t('profileSetup.usernameHint')}
        error={usernameMessage}
      />

      {invitesEnabled ? (
        <TextField
          label={t('profileSetup.inviteCode')}
          hint={t('profileSetup.inviteCodeHint')}
          value={inviteCode}
          onChangeText={setInviteCode}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={20}
        />
      ) : null}

      <Checkbox
        checked={accepted}
        onChange={setAccepted}
        accessibilityLabel={t('profileSetup.termsA11y')}
      >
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
  avatar: {
    alignSelf: 'center',
    width: 96,
    height: 96,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 96,
    height: 96,
  },
  center: {
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  link: {
    color: colors.text,
    textDecorationLine: 'underline',
  },
  error: {
    color: colors.warm,
    textAlign: 'center',
  },
}));
