import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import { updateMyProfile } from '@/api/profile';
import { useTravelMode } from '@/api/travel';
import type { CityId, CourageLevel, MyProfile } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { CityPicker } from '@/components/CityPicker';
import { ChoiceCard } from '@/components/ChoiceCard';
import { LoadingView } from '@/components/StateViews';
import { SubScreen } from '@/components/SubScreen';
import { TextField } from '@/components/TextField';
import { useMyProfile } from '@/hooks/queries';
import { pickAvatar, saveAvatar } from '@/lib/avatar';
import { errorMessage } from '@/lib/errors';
import { queryKeys } from '@/lib/queryClient';
import { makeStyles, spacing } from '@/theme';

export default function EditProfileScreen() {
  const profile = useMyProfile();
  if (!profile.data) return <LoadingView />;
  return <EditProfileForm me={profile.data} />;
}

// The form starts with the current profile values.
function EditProfileForm({ me }: { me: MyProfile }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [displayName, setDisplayName] = useState(me.display_name ?? '');
  const [courage, setCourage] = useState<CourageLevel>(me.courage_level ?? 1);
  const [city, setCity] = useState<CityId>(me.city_id ?? 'vienna');
  const travelling = useTravelMode().data === true;
  const [busy, setBusy] = useState<null | 'save' | 'avatar'>(null);
  const [error, setError] = useState<string | null>(null);

  async function onAvatar() {
    const uri = await pickAvatar();
    if (!uri) return;
    setBusy('avatar');
    try {
      await saveAvatar(me.id, uri, me.avatar_path);
      await queryClient.invalidateQueries({ queryKey: queryKeys.myProfile });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function onSave() {
    if (!displayName.trim()) return;
    setBusy('save');
    setError(null);
    try {
      await updateMyProfile(me.id, {
        display_name: displayName.trim(),
        courage_level: courage,
        ...(travelling ? null : { city_id: city }),
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.myProfile });
      if (!travelling && city !== me.city_id) {
        await Promise.all(['map', 'outings', 'challenges', 'today'].map(key =>
          queryClient.invalidateQueries({ queryKey: [key] })));
      }
      // A new city/courage level applies from tomorrow's quest on.
      queryClient.invalidateQueries({ queryKey: ['progress'] });
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <SubScreen title={t('settings.editProfile')}>
      <Pressable
        onPress={onAvatar}
        accessibilityRole="button"
        accessibilityLabel={t('profileSetup.avatar')}
        style={styles.avatar}
      >
        <Avatar name={me.display_name ?? '?'} path={me.avatar_path} size={96} />
        <AppText variant="label">{busy === 'avatar' ? t('common.loading') : t('settings.changeAvatar')}</AppText>
      </Pressable>

      <TextField label={t('profileSetup.displayName')} value={displayName} onChangeText={setDisplayName} maxLength={40} />
      <TextField label={t('profileSetup.username')} value={`@${me.username ?? ''}`} editable={false} hint={t('settings.usernameFixed')} />

      <AppText variant="heading" accessibilityRole="header">
        {t('courage.title')}
      </AppText>
      <View style={styles.choices}>
        {([1, 2, 3] as CourageLevel[]).map((level) => (
          <ChoiceCard
            key={level}
            badge={t('courage.levelBadge', { level })}
            title={t(`courage.level${level}.title`)}
            selected={courage === level}
            onPress={() => setCourage(level)}
          />
        ))}
      </View>

      <AppText variant="heading" accessibilityRole="header">
        {t('city.title')}
      </AppText>
      <CityPicker value={travelling ? me.city_id : city} onChange={setCity} disabled={travelling} />
      <AppText variant="secondary">{t(travelling ? 'settings.travelOn' : 'settings.changesFromTomorrow')}</AppText>

      {error ? (
        <AppText variant="bodyStrong" style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      <Button title={t('common.save')} onPress={onSave} loading={busy === 'save'} disabled={!displayName.trim()} />
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  avatar: {
    alignSelf: 'center',
    alignItems: 'center',
    gap: spacing.sm,
  },
  choices: {
    gap: spacing.sm,
  },
  error: {
    color: colors.warm,
  },
}));
