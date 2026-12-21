import { feedback } from '@/lib/haptics';
import { GlassView } from 'expo-glass-effect';
import { useGlassEnabled } from '@/lib/glass';
import { useQueryClient } from '@tanstack/react-query';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useOutings } from '@/api/discovery';
import { completeQuest, fetchMyMap, fetchToday } from '@/api/quests';
import { deleteFiles, resizeImage, uploadJpeg } from '@/api/storage';
import type { Quest, Today } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FriendTagPicker } from '@/components/FriendTagPicker';
import { IconButton } from '@/components/IconButton';
import { RevealMark } from '@/components/marks';
import { PhotoPair } from '@/components/PhotoPair';
import { LoadingView } from '@/components/StateViews';
import { useFriends, useLanguage, useMyProfile, useToday } from '@/hooks/queries';
import { cities } from '@/lib/cities';
import { walkingRoute } from '@/lib/directions';
import { AppError, errorMessage, getErrorCode } from '@/lib/errors';
import { cityCenters, distanceMeters, findDistrict } from '@/lib/geo';
import { getCheckInLocation } from '@/lib/location';
import { queryKeys } from '@/lib/queryClient';
import { FOG_DEFAULTS } from '@/lib/fog';
import { cellKeys } from '@/lib/reveal';
import { useConfig, useFlag } from '@/store/remote';
import { useRevealStore } from '@/store/reveal';
import { useUserId } from '@/store/session';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

type Step = 'back' | 'front' | 'review';

const PHOTO_MAX_WIDTH = 1080;

// What went wrong decides which recovery we offer.
type Problem = {
  kind: 'denied' | 'inaccurate' | 'unavailable' | 'far' | 'stale' | 'unknown' | 'other';
  message: string;
};

function isDoneToday(today: Today, quest: Quest): boolean {
  if (today.main.id === quest.id) return today.completed_slot === 'main';
  if (today.easy.id === quest.id) return today.completed_slot === 'easy';
  if (today.boss?.id === quest.id) return today.boss_completed;
  return false;
}

export default function ProofScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { id, outing } = useLocalSearchParams<{ id: string; outing?: string }>();
  const today = useToday();
  const outings = useOutings(today.data?.date, outing === '1');
  const extra = outings.items.find((item) => item.quest.id === id && item.open && !item.done);
  const quest = outing === '1' ? extra?.quest : [today.data?.main, today.data?.easy, today.data?.boss].find(
    (q) => q?.id === id,
  );
  const [startMode, setStartMode] = useState<'solo' | 'group' | null>(null);
  const [permission, requestPermission] = useCameraPermissions();

  if (!quest) {
    if (today.isPending || (outing === '1' && outings.isFetching)) return <LoadingView />;
    return (
      <SafeAreaView style={[styles.page, styles.permission]}>
        <AppText variant="body">{t('errors.QUEST_NOT_ASSIGNED')}</AppText>
        <Button title={t('proof.backToToday')} onPress={() => router.dismissAll()} />
      </SafeAreaView>
    );
  }

  // A returning user can shoot immediately on a portable quest. Group mode stays in review.
  if (!startMode && !permission && quest.latitude == null && !extra) return <LoadingView />;
  if (!startMode && (quest.latitude != null || extra || !permission?.granted)) return <Intro quest={quest} venue={extra?.kind === 'city_events' ? extra.place : undefined} onStart={setStartMode} />;

  if (!permission) return <LoadingView />;
  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.canvas, styles.permission]}>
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

  return <ProofFlow quest={quest} outing={outing === '1'} startTogether={startMode === 'group'} />;
}

function Intro({ quest, venue, onStart }: { quest: Quest; venue?: string; onStart: (mode: 'solo' | 'group') => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const friends = useFriends();
  const canGroup = useFlag('together') && quest.tier !== 'boss';
  const limit = useConfig<number>('coop.max_tags', 3);
  const hasFriends = friends.data?.some((friend) => friend.status === 'friends');
  const needsLocation = quest.latitude != null && quest.longitude != null;
  const city = useMyProfile().data?.city_id;
  const destination = needsLocation
    ? `${quest.latitude},${quest.longitude}`
    : venue && city ? `${venue.split(' · ')[0]}, ${t(`cities.${city}`)}, ${cities.get(city)?.country ?? ''}` : null;
  const [routeMode, setRouteMode] = useState<'solo' | 'group' | null>(null);

  async function navigate(mode: 'solo' | 'group') {
    if (!destination) return onStart(mode);
    setRouteMode(mode);
    try {
      await Linking.openURL(walkingRoute(destination, Platform.OS === 'ios'));
    } catch {
      Alert.alert(t('directions.failed'), destination);
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.topBar}>
        <IconButton icon={<X size={24} color={colors.text} />} onPress={() => router.back()} accessibilityLabel={t('common.close')} />
      </View>
      <ScrollView contentContainerStyle={styles.introContent}>
        <RevealMark size={40} />
        <AppText variant="title" style={{textAlign: 'center'}} accessibilityRole="header">
          {quest.title}
        </AppText>
        <AppText variant="body" style={{textAlign: 'center', color: colors.muted}}>{quest.description}</AppText>
        <View style={styles.notes}>
          <AppText variant="secondary">{t('proof.introPhotos')}</AppText>
          {needsLocation ? <AppText variant="secondary">{t('proof.locationNote')}</AppText> : null}
          <AppText variant="secondary">{t('proof.audience')}</AppText>
        </View>
      </ScrollView>
      <View style={styles.footer}>
        {destination && !routeMode ? (
          <Button title={t('directions.start')} onPress={() => navigate('solo')} />
        ) : null}
        <Button
          title={destination ? t('directions.arrived') : t('proof.introCta')}
          variant={destination && !routeMode ? 'ghost' : 'primary'}
          onPress={() => onStart(routeMode ?? 'solo')}
        />
        {routeMode ? <Button title={t('directions.again')} variant="secondary" onPress={() => navigate(routeMode)} /> : null}
        {!routeMode && canGroup && limit > 0 && hasFriends ? (
          <Button title={t('together.begin')} variant="secondary" onPress={() => navigate('group')} />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

function ProofFlow({ quest, outing, startTogether }: { quest: Quest; outing: boolean; startTogether: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const userId = useUserId();
  const profile = useMyProfile();
  const lang = useLanguage();
  const glass = useGlassEnabled();
  const camera = useRef<CameraView>(null);
  const friends = useFriends();
  const tagsEnabled = useFlag('coop_tags');
  const canGroup = useFlag('together') && quest.tier !== 'boss';
  const { height } = useWindowDimensions();
  const [showFriends, setShowFriends] = useState(startTogether);
  const [group, setGroup] = useState(startTogether);
  const maxTags = useConfig<number>('coop.max_tags', 3);
  const maxDistanceBonus = useConfig<number>('location.max_accuracy_bonus_m', 50);
  const minAccuracy = useConfig<number>('location.min_accuracy_m', 100);
  const cellSizeM = useConfig('map.cell_size_m', FOG_DEFAULTS.cellSizeM);
  const radiusCells = useConfig('map.reveal_radius_cells', FOG_DEFAULTS.radiusCells);
  const [tagged, setTagged] = useState<string[]>([]);
  const friendList = (friends.data ?? []).filter((f) => f.status === 'friends');

  const [step, setStep] = useState<Step>('back');
  const [cameraReady, setCameraReady] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [backUri, setBackUri] = useState<string | null>(null);
  const [frontUri, setFrontUri] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  // A second tap in the same frame must not start a second upload.
  const submitLock = useRef(false);
  // Photos that are already uploaded. Kept after an unknown result so a retry
  // does not upload twice and so a completion that did arrive keeps its photos.
  const uploaded = useRef<{ back: string; front: string } | null>(null);

  const needsLocation = quest.latitude !== null && quest.longitude !== null;

  async function onShutter() {
    if (!camera.current || !cameraReady || capturing || switching) return;
    setCapturing(true);
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.85 });
      feedback('tap');
      if (step === 'back') {
        setBackUri(photo.uri);
        uploaded.current = null;
        if (frontUri) {
          setStep('review');
        } else {
          // Switch to the selfie camera. Give it a moment to start.
          setSwitching(true);
          setCameraReady(false);
          setStep('front');
          setTimeout(() => setSwitching(false), 700);
        }
      } else {
        setFrontUri(photo.uri);
        uploaded.current = null;
        setStep('review');
      }
    } catch (e) {
      setProblem({ kind: 'other', message: errorMessage(e) });
    } finally {
      setCapturing(false);
    }
  }

  // Retaking one photo keeps the other one.
  function retake(which: 'back' | 'front') {
    setProblem(null);
    setCameraReady(false);
    setStep(which);
  }

  function refreshAfterCompletion() {
    for (const key of ['outings', 'memories', 'together', 'challenges', 'achievements', 'invite', 'leaderboard', 'notifications', 'profile', 'today', 'progress', 'feed', 'map', 'duels']) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  }

  // Did the quest arrive although we did not get an answer? true / false / null (cannot tell).
  async function reconcile(): Promise<boolean | null> {
    try {
      const fresh = await queryClient.fetchQuery({
        queryKey: queryKeys.today(lang),
        queryFn: () => fetchToday(lang),
        staleTime: 0,
      });
      return isDoneToday(fresh, quest);
    } catch {
      return null;
    }
  }

  async function onSubmit() {
    if (submitLock.current || !userId || !backUri || !frontUri) return;
    submitLock.current = true;
    setSubmitting(true);
    setProblem(null);
    let saving = false;
    try {
      // 1. Location check-in (only used for the check and your own map).
      setStatus(t('proof.statusLocation'));
      const location = await getCheckInLocation(needsLocation);
      if (needsLocation && location) {
        if (location.accuracy !== null && location.accuracy > minAccuracy) throw new AppError('LOCATION_INACCURATE');
        if (quest.radius_m) {
          const distance = distanceMeters(location.latitude, location.longitude, quest.latitude!, quest.longitude!);
          const tolerance = Math.min(location.accuracy ?? 0, maxDistanceBonus);
          if (distance > quest.radius_m + tolerance) {
            setProblem({ kind: 'far', message: t('proof.tooFar', { meters: Math.round(distance - quest.radius_m) }) });
            return;
          }
        }
      }
      const cityId = profile.data?.city_id;
      const districtId = location && cityId ? findDistrict(cityId, location.latitude, location.longitude) : null;

      // 2. Make photos smaller and upload them (skipped when they are already up).
      if (!uploaded.current) {
        setStatus(t('proof.statusUpload'));
        const [backSmall, frontSmall] = await Promise.all([
          resizeImage(backUri, PHOTO_MAX_WIDTH),
          resizeImage(frontUri, PHOTO_MAX_WIDTH / 2),
        ]);
        const backPath = await uploadJpeg('proofs', userId, backSmall);
        const frontPath = await uploadJpeg('proofs', userId, frontSmall).catch((e) => {
          deleteFiles('proofs', [backPath]).catch(() => {});
          throw e;
        });
        uploaded.current = { back: backPath, front: frontPath };
      }

      // The map as it is right now, to show the new cells on the result screen.
      // Not essential: without it the result simply has no reveal section.
      try {
        const map = await queryClient.fetchQuery({ queryKey: queryKeys.map, queryFn: fetchMyMap, staleTime: 0 });
        const center = cityCenters[(cityId as keyof typeof cityCenters) ?? 'vienna'] ?? cityCenters.vienna;
        useRevealStore.getState().setBefore(cellKeys(map.places, { cellSizeM, radiusCells, refLatitude: center.latitude }));
      } catch {
        useRevealStore.getState().setBefore(null);
      }

      // 3. The server checks everything and awards XP and streak.
      setStatus(t('proof.statusSaving'));
      saving = true;
      const result = await completeQuest({
        questId: quest.id,
        photoBackPath: uploaded.current.back,
        photoFrontPath: uploaded.current.front,
        latitude: location?.latitude ?? null,
        longitude: location?.longitude ?? null,
        accuracy: location?.accuracy ?? null,
        districtId,
        outing,
        guests: group ? tagged : [],
        taggedUserIds: !group && tagsEnabled ? tagged : [],
        lang,
      });
      uploaded.current = null;
      refreshAfterCompletion();
      router.replace({
        pathname: '/quest/success',
        params: { result: JSON.stringify(result), photo: backUri },
      });
    } catch (e) {
      const code = getErrorCode(e);
      // No answer from the server: find out what happened before we say anything.
      if (saving && (code === 'NETWORK' || code === null)) {
        setStatus(t('proof.checking'));
        const arrived = await reconcile();
        if (arrived) {
          feedback('success');
          uploaded.current = null;
          refreshAfterCompletion();
          router.dismissAll();
          return;
        }
        if (arrived === null) {
          setProblem({ kind: 'unknown', message: t('proof.checkFailed') });
          return;
        }
      }
      if (code === 'ALREADY_COMPLETED') {
        refreshAfterCompletion();
        setProblem({ kind: 'stale', message: errorMessage(e) });
      } else {
        if (uploaded.current && code !== 'NETWORK') {
          deleteFiles('proofs', [uploaded.current.back, uploaded.current.front]).catch(() => {});
          uploaded.current = null;
        }
        setProblem({
          kind:
            code === 'LOCATION_DENIED' || code === 'LOCATION_REQUIRED'
              ? 'denied'
              : code === 'LOCATION_UNAVAILABLE'
                ? 'unavailable'
                : code === 'LOCATION_INACCURATE'
                  ? 'inaccurate'
                  : code === 'OUT_OF_RANGE'
                    ? 'far'
                    : code === 'QUEST_NOT_ASSIGNED'
                      ? 'stale'
                      : 'other',
          message: errorMessage(e),
        });
        if (code === 'QUEST_NOT_ASSIGNED') queryClient.invalidateQueries({ queryKey: ['today'] });
      }
    } finally {
      submitLock.current = false;
      setSubmitting(false);
      setStatus(null);
    }
  }

  if (step === 'review' && backUri && frontUri) {
    return (
      <SafeAreaView style={styles.page}>
        <View style={styles.topBar}>
          <IconButton icon={<X size={24} color={colors.text} />} onPress={() => router.back()} accessibilityLabel={t('common.close')} />
        </View>
        <ScrollView contentContainerStyle={styles.reviewContent} keyboardShouldPersistTaps="handled">
          <AppText variant="heading" style={{textAlign: 'center'}} accessibilityRole="header">
            {quest.title}
          </AppText>
          <View style={{ alignSelf: 'center', width: '100%', maxWidth: Math.max(184, (height - 430) * 0.8) }}>
            <PhotoPair backUri={backUri} frontUri={frontUri} label={quest.title} />
          </View>
          <View style={styles.retakeRow}>
            <Button title={t('proof.retakePlace')} variant="ghost" onPress={() => retake('back')} disabled={submitting} style={styles.flex} />
            <Button title={t('proof.retakeSelfie')} variant="ghost" onPress={() => retake('front')} disabled={submitting} style={styles.flex} />
          </View>

          {group || ((tagsEnabled || canGroup) && maxTags > 0 && friendList.length > 0) ? (
            <View style={styles.tagBlock}>
              {!group && !tagged.length && (
                <Button variant="ghost" title={showFriends ? t('common.close') : t('friends.title') + ' +'}
                  disabled={submitting} onPress={() => setShowFriends(!showFriends)} />
              )}
              {showFriends && (group || canGroup) ? (
                <Button
                  title={group ? t('together.solo') : t('together.start')}
                  variant="secondary"
                  disabled={submitting}
                  onPress={() => { setGroup(!group); setTagged([]); }}
                />
              ) : null}
              {showFriends && (group || tagsEnabled) ? (
                <>
                  <FriendTagPicker friends={friendList} selected={tagged} max={group ? Math.min(3, maxTags) : maxTags} onChange={setTagged} />
                  <AppText variant="secondary">{group ? t('together.explain') : t('proof.coopExplain')}</AppText>
                </>
              ) : null}
            </View>
          ) : null}

          <AppText variant="secondary">{t('proof.audience')}</AppText>
          {needsLocation ? <AppText variant="secondary">{t('proof.locationNote')}</AppText> : null}
        </ScrollView>

        <View style={styles.footer}>
          {problem ? (
            <View accessibilityLiveRegion="assertive">
              <AppText variant="bodyStrong" style={styles.problem}>
                {problem.message}
              </AppText>
              {problem.kind === 'denied' ? (
                <Button title={t('proof.openSettings')} variant="secondary" onPress={() => Linking.openSettings()} />
              ) : null}
              {problem.kind === 'stale' ? (
                <Button title={t('proof.backToToday')} variant="secondary" onPress={() => router.dismissAll()} />
              ) : null}
            </View>
          ) : null}
          {status ? (
            <AppText variant="secondary" accessibilityLiveRegion="polite">
              {status}
            </AppText>
          ) : null}
          <Button
            title={problem?.kind === 'unknown' ? t('proof.checkAgain') : t('proof.send')}
            onPress={onSubmit}
            loading={submitting}
            disabled={problem?.kind === 'stale' || (group && (!canGroup || !tagged.length))}
          />
        </View>
      </SafeAreaView>
    );
  }

  const isFront = step === 'front';
  const cameraControls = (
    <View style={styles.cameraTop}>
        <IconButton plain icon={<X size={24} color={colors.onDeep} />} onPress={() => router.back()} accessibilityLabel={t('common.close')} />
        <View
          style={styles.progress}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t('proof.progress', { step: isFront ? 2 : 1 })}
          accessibilityValue={{ min: 1, max: 2, now: isFront ? 2 : 1 }}
        >
          <View style={[styles.segment, styles.segmentOn]} />
          <View style={[styles.segment, isFront && styles.segmentOn]} />
        </View>
        <AppText variant="label" style={styles.lightSoftLeft}>
          {t('proof.progress', { step: isFront ? 2 : 1 })}
        </AppText>
      </View>
  );
  return (
    <SafeAreaView style={styles.canvas} edges={['top', 'bottom']}>
      {!glass && cameraControls}
      <View style={styles.previewWrap}>
        <View style={styles.preview}>
          <CameraView
            key={step}
            ref={camera}
            style={styles.cameraFill}
            facing={isFront ? 'front' : 'back'}
            mirror={isFront}
            onCameraReady={() => setCameraReady(true)}
            accessibilityLabel={isFront ? t('proof.a11yFrontCamera') : t('proof.a11yBackCamera')}
          />
          {glass && (
            <GlassView glassEffectStyle="clear" colorScheme="dark" tintColor={colors.canvas + '70'}
              style={{ position: 'absolute', top: spacing.sm, left: spacing.sm, right: spacing.sm, borderRadius: 24, paddingHorizontal: spacing.md }}>
              {cameraControls}
            </GlassView>
          )}
        </View>
      </View>

      <View style={styles.instruction}>
        <AppText variant="heading" style={styles.light} accessibilityLiveRegion="polite">
          {isFront ? t(group ? 'together.selfie' : 'proof.hintSelfie') : t('proof.hintPlace')}
        </AppText>
        <AppText variant="secondary" style={styles.lightSoft} numberOfLines={1}>
          {quest.title}
        </AppText>
        {problem ? (
          <AppText variant="secondary" style={styles.lightSoft} accessibilityLiveRegion="assertive">
            {problem.message}
          </AppText>
        ) : null}
      </View>

      <View style={styles.shutterRow}>
        <Pressable
          onPress={onShutter}
          disabled={!cameraReady || capturing || switching}
          accessibilityRole="button"
          accessibilityLabel={isFront ? t('proof.shutterSelfie') : t('proof.shutterPlace')}
          style={({ pressed }) => [styles.shutter, (pressed || !cameraReady || switching) && styles.shutterPressed]}
        >
          <View style={styles.shutterInner} />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const SHUTTER = 78;

const useStyles = makeStyles((colors) => ({
  canvas: {
    flex: 1,
    backgroundColor: colors.canvas,
    paddingHorizontal: layout.screenPadding,
  },
  permission: {
    justifyContent: 'center',
    gap: spacing.lg,
  },
  page: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  topBar: {
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
  },
  introContent: {
    flexGrow: 1, justifyContent: 'center', alignItems: 'center',
    width: '100%', maxWidth: 560, alignSelf: 'center',
    padding: layout.screenPadding,
    gap: spacing.lg,
  },
  notes: {
    gap: spacing.sm,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  reviewContent: {
    width: '100%', maxWidth: 480, alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  retakeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  tagBlock: {
    gap: spacing.sm,
  },
  footer: {
    width: '100%', maxWidth: 560, alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
  },
  problem: {
    color: colors.text,
    marginBottom: spacing.sm,
  },
  cameraTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginLeft: -spacing.sm,
  },
  progress: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xs,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.onDeepMuted,
    opacity: 0.35,
  },
  segmentOn: {
    backgroundColor: colors.onDeep,
    opacity: 1,
  },
  lightSoftLeft: {
    color: colors.onDeepMuted,
    minWidth: 40,
    textAlign: 'right',
  },
  previewWrap: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  preview: {
    height: '100%',
    maxWidth: '100%',
    aspectRatio: 4 / 5,
    borderRadius: radius.button,
    overflow: 'hidden',
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.onDeepMuted,
  },
  cameraFill: {
    flex: 1,
  },
  instruction: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingBottom: spacing.md,
  },
  shutterRow: {
    alignItems: 'center',
    paddingBottom: spacing.sm,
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
  light: {
    color: colors.onDeep,
    textAlign: 'center',
  },
  lightSoft: {
    color: colors.onDeepMuted,
    textAlign: 'center',
  },
}));
