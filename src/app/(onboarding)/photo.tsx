import { Image } from 'expo-image';
import { Camera } from 'lucide-react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { OnboardingLayout } from '@/components/OnboardingLayout';
import { pickAvatar } from '@/lib/avatar';
import { useOnboardingSteps } from '@/lib/onboardingSteps';
import { useOnboardingStore } from '@/store/onboarding';
import { makeStyles, radius, useColors } from '@/theme';

export default function PhotoScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { goNext } = useOnboardingSteps();
  const avatarUri = useOnboardingStore((s) => s.avatarUri);
  const setAvatarUri = useOnboardingStore((s) => s.setAvatarUri);

  async function onChoose() {
    const uri = await pickAvatar();
    if (uri) setAvatarUri(uri);
  }

  return (
    <OnboardingLayout
      step="photo"
      title={t('onboarding.photo.title')}
      subtitle={t('onboarding.photo.subtitle')}
      footer={
        avatarUri ? (
          <>
            <Button title={t('common.continue')} onPress={() => goNext('photo')} />
            <Button title={t('onboarding.photo.change')} variant="ghost" onPress={onChoose} />
          </>
        ) : (
          <>
            <Button title={t('onboarding.photo.choose')} onPress={onChoose} />
            <Button title={t('onboarding.skip')} variant="ghost" onPress={() => goNext('photo')} />
          </>
        )
      }
    >
      <Pressable
        onPress={onChoose}
        accessibilityRole="button"
        accessibilityLabel={t('profileSetup.avatar')}
        style={styles.avatar}
      >
        {avatarUri ? (
          <Image source={{ uri: avatarUri }} style={styles.image} />
        ) : (
          <Camera size={36} color={colors.muted} />
        )}
      </Pressable>
    </OnboardingLayout>
  );
}

const useStyles = makeStyles((colors) => ({
  avatar: {
    alignSelf: 'center',
    width: 160,
    height: 160,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: { width: 160, height: 160 },
}));
