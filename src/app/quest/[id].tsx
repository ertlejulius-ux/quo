import { useQueryClient } from '@tanstack/react-query';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, MapPin, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { completeQuest } from '@/api/quests';
import { deleteFiles, resizeImage, uploadJpeg } from '@/api/storage';
import type { Quest } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FriendTagPicker } from '@/components/FriendTagPicker';
import { IconButton } from '@/components/IconButton';
import { LoadingView } from '@/components/StateViews';
import { useFriends, useLanguage, useMyProfile, useToday } from '@/hooks/queries';
import { errorMessage } from '@/lib/errors';
import { distanceMeters, findDistrict } from '@/lib/geo';
import { getCheckInLocation } from '@/lib/location';
import { useConfig, useFlag } from '@/store/remote';
import { useUserId } from '@/store/session';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

type Step = 'back' | 'front' | 'review';

const PHOTO_MAX_WIDTH = 1080;

export default function ProofScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const quest: Quest | undefined = [today.data?.main, today.data?.easy, today.data?.boss].find(
    (q) => q?.id === id,
  ) ?? undefined;

  const [permission, requestPermission] = useCameraPermissions();

  if (!quest) return <LoadingView />;
  if (!permission) return <LoadingView />;
  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.safe, styles.permission]}>
        <AppText variant="title" style={styles.light}>
          {t('proof.cameraTitle')}
        </AppText>
        <AppText variant="body" style={styles.lightSoft}>
          {t('proof.cameraText')}
        </AppText>
        <Button
          title={permission.canAskAgain ? t('proof.cameraAllow') : t('proof.openSettings')}
          variant="light"
          onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
        />
        <Button title={t('common.cancel')} variant="ghostLight" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  return <ProofCamera quest={quest} />;
}

function ProofCamera({ quest }: { quest: Quest }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const userId = useUserId();
  const profile = useMyProfile();
  const lang = useLanguage();
  const camera = useRef<CameraView>(null);
  const friends = useFriends();
  const tagsEnabled = useFlag('coop_tags');
  const maxTags = useConfig<number>('coop.max_tags', 3);
  const [tagged, setTagged] = useState<string[]>([]);
  const friendList = (friends.data ?? []).filter((f) => f.status === 'friends');
  const maxDistanceBonus = useConfig<number>('location.max_accuracy_bonus_m', 50);

  const [step, setStep] = useState<Step>('back');
  const [cameraReady, setCameraReady] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [backUri, setBackUri] = useState<string | null>(null);
  const [frontUri, setFrontUri] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | 'capture' | 'submit'>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const needsLocation = quest.latitude !== null && quest.longitude !== null;

  async function onShutter() {
    if (!camera.current || !cameraReady || busy || switching) return;
    setBusy('capture');
    setError(null);
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.85 });
      if (step === 'back') {
        setBackUri(photo.uri);
        // Switch to the selfie camera. Give it a moment to start.
        setSwitching(true);
        setStep('front');
        setTimeout(() => setSwitching(false), 700);
      } else {
        setFrontUri(photo.uri);
        setStep('review');
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  function onRetake() {
    setBackUri(null);
    setFrontUri(null);
    setError(null);
    setCameraReady(false); // the camera starts again and reports when it's ready
    setStep('back');
  }

  async function onSubmit() {
    if (!userId || !backUri || !frontUri) return;
    setBusy('submit');
    setError(null);
    const uploaded: string[] = [];
    try {
      // 1. Location check-in (only used for the check and your own map).
      setStatus(t('proof.statusLocation'));
      const location = await getCheckInLocation(needsLocation);
      if (needsLocation && location && quest.radius_m) {
        const distance = distanceMeters(location.latitude, location.longitude, quest.latitude!, quest.longitude!);
        const tolerance = Math.min(location.accuracy ?? 0, maxDistanceBonus);
        if (distance > quest.radius_m + tolerance) {
          setError(t('proof.tooFar', { meters: Math.round(distance - quest.radius_m) }));
          return;
        }
      }
      const cityId = profile.data?.city_id;
      const districtId =
        location && cityId ? findDistrict(cityId, location.latitude, location.longitude) : null;

      // 2. Make photos smaller and upload them.
      setStatus(t('proof.statusUpload'));
      const [backSmall, frontSmall] = await Promise.all([
        resizeImage(backUri, PHOTO_MAX_WIDTH),
        resizeImage(frontUri, PHOTO_MAX_WIDTH / 2),
      ]);
      const backPath = await uploadJpeg('proofs', userId, backSmall);
      uploaded.push(backPath);
      const frontPath = await uploadJpeg('proofs', userId, frontSmall);
      uploaded.push(frontPath);

      // 3. The server checks everything and awards XP and streak.
      setStatus(t('proof.statusSaving'));
      const result = await completeQuest({
        questId: quest.id,
        photoBackPath: backPath,
        photoFrontPath: frontPath,
        latitude: location?.latitude ?? null,
        longitude: location?.longitude ?? null,
        accuracy: location?.accuracy ?? null,
        districtId,
        taggedUserIds: tagsEnabled ? tagged : [],
        lang,
      });

      for (const key of ['challenges', 'achievements', 'invite', 'leaderboard', 'notifications', 'profile']) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
      queryClient.invalidateQueries({ queryKey: ['today'] });
      queryClient.invalidateQueries({ queryKey: ['progress'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['map'] });
      queryClient.invalidateQueries({ queryKey: ['duels'] });

      router.replace({
        pathname: '/quest/success',
        params: { result: JSON.stringify(result), photo: backUri },
      });
    } catch (e) {
      // Don't leave unused photos lying around.
      deleteFiles('proofs', uploaded).catch(() => {});
      setError(errorMessage(e));
    } finally {
      setBusy(null);
      setStatus(null);
    }
  }

  const steps = [
    { key: 'back', label: t('proof.stepPlace'), done: !!backUri },
    { key: 'front', label: t('proof.stepSelfie'), done: !!frontUri },
    { key: 'location', label: needsLocation ? t('proof.stepCheckIn') : t('proof.stepSend'), done: false },
  ];

  return (
    <View style={styles.safe}>
      {step === 'review' && backUri ? (
        <Image source={{ uri: backUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing={step === 'front' ? 'front' : 'back'}
          mirror={step === 'front'}
          onCameraReady={() => setCameraReady(true)}
          accessibilityLabel={step === 'front' ? t('proof.a11yFrontCamera') : t('proof.a11yBackCamera')}
        />
      )}

      <SafeAreaView style={styles.overlay} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <View style={styles.closeButton}>
            <IconButton
              icon={<X size={24} color={colors.onDeep} />}
              onPress={() => router.back()}
              accessibilityLabel={t('common.close')}
            />
          </View>
          {backUri && step !== 'back' ? (
            <View style={styles.selfieWindow}>
              <Image
                source={{ uri: step === 'review' ? (frontUri ?? backUri) : backUri }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                accessibilityLabel={t('proof.a11yPreview')}
              />
            </View>
          ) : null}
        </View>

        <View style={styles.hint}>
          <AppText variant="bodyStrong" style={styles.light}>
            {quest.title}
          </AppText>
          <AppText variant="secondary" style={styles.lightSoft}>
            {step === 'front' ? t('proof.hintSelfie') : t('proof.hintPlace')}
          </AppText>
        </View>

        <View style={styles.bottom}>
          <View style={styles.steps}>
            {steps.map((s, i) => (
              <View key={s.key} style={styles.stepRow}>
                <View style={[styles.stepDot, s.done && styles.stepDotDone]}>
                  {s.done ? (
                    <Check size={14} color={colors.text} strokeWidth={3} />
                  ) : s.key === 'location' && needsLocation ? (
                    <MapPin size={14} color={colors.onDeep} />
                  ) : (
                    <AppText variant="label" style={styles.light}>
                      {i + 1}
                    </AppText>
                  )}
                </View>
                <AppText variant="secondary" style={styles.light}>
                  {s.label}
                </AppText>
              </View>
            ))}
          </View>

          {error ? (
            <AppText variant="bodyStrong" style={styles.error} accessibilityLiveRegion="assertive">
              {error}
            </AppText>
          ) : null}
          {status ? (
            <AppText variant="secondary" style={styles.lightSoft} accessibilityLiveRegion="polite">
              {status}
            </AppText>
          ) : null}

          {step === 'review' && tagsEnabled && maxTags > 0 && friendList.length > 0 ? (
            <FriendTagPicker friends={friendList} selected={tagged} max={maxTags} onChange={setTagged} light />
          ) : null}

          {step === 'review' ? (
            <View style={styles.reviewButtons}>
              <Button title={t('proof.send')} variant="light" onPress={onSubmit} loading={busy === 'submit'} />
              <Button
                title={t('proof.retake')}
                variant="ghostLight"
                onPress={onRetake}
                disabled={busy !== null}
              />
            </View>
          ) : (
            <Pressable
              onPress={onShutter}
              disabled={!cameraReady || busy !== null || switching}
              accessibilityRole="button"
              accessibilityLabel={step === 'back' ? t('proof.shutterPlace') : t('proof.shutterSelfie')}
              style={({ pressed }) => [
                styles.shutter,
                (pressed || !cameraReady || switching) && styles.shutterPressed,
              ]}
            >
              <View style={styles.shutterInner} />
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const SHUTTER = 78;

const useStyles = makeStyles((colors) => ({
  safe: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  permission: {
    padding: layout.screenPadding,
    justifyContent: 'center',
    gap: spacing.lg,
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingTop: spacing.sm,
  },
  closeButton: {
    backgroundColor: 'rgba(33,30,25,0.55)',
    borderRadius: radius.pill,
  },
  selfieWindow: {
    width: 104,
    height: 140,
    borderRadius: radius.button,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.onDeep,
    backgroundColor: colors.canvas,
  },
  hint: {
    alignSelf: 'center',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.card,
    backgroundColor: 'rgba(33,30,25,0.6)',
    maxWidth: '100%',
  },
  bottom: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.lg,
    borderRadius: radius.cardLarge,
    backgroundColor: 'rgba(33,30,25,0.6)',
    paddingHorizontal: spacing.lg,
  },
  steps: {
    alignSelf: 'stretch',
    gap: spacing.sm,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.onDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: {
    backgroundColor: colors.onDeep,
  },
  shutter: {
    width: SHUTTER,
    height: SHUTTER,
    borderRadius: SHUTTER / 2,
    borderWidth: 4,
    borderColor: colors.onDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterPressed: {
    opacity: 0.5,
  },
  shutterInner: {
    width: SHUTTER - 16,
    height: SHUTTER - 16,
    borderRadius: (SHUTTER - 16) / 2,
    backgroundColor: colors.onDeep,
  },
  reviewButtons: {
    alignSelf: 'stretch',
    gap: spacing.sm,
  },
  light: {
    color: colors.onDeep,
  },
  lightSoft: {
    color: colors.onDeepMuted,
    textAlign: 'center',
  },
  error: {
    color: colors.onDeepMuted,
    textAlign: 'center',
  },
}));
