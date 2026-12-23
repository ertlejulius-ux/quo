import { useQueryClient } from '@tanstack/react-query';
import { useCameraPermissions } from 'expo-camera';
import { useForegroundPermissions } from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Alert, Linking, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { type ChoiceQuest, completeChoice, completeEvent, fetchChoices } from '@/api/choices';
import { deleteFiles, resizeImage, uploadJpeg } from '@/api/storage';
import { AppText } from '@/components/AppText';
import { type Audience, AudiencePicker } from '@/components/AudiencePicker';
import { Button } from '@/components/Button';
import { FriendTagPicker } from '@/components/FriendTagPicker';
import { IconButton } from '@/components/IconButton';
import { RevealMark } from '@/components/marks';
import { PhotoPair } from '@/components/PhotoPair';
import { ProofCamera } from '@/components/ProofCamera';
import { LoadingView } from '@/components/StateViews';
import { useChoices, useGroups } from '@/hooks/choices';
import { useFriends, useLanguage, useMyProfile } from '@/hooks/queries';
import { useAwayCheck } from '@/hooks/useAwayCheck';
import { cities } from '@/lib/cities';
import { walkingRoute } from '@/lib/directions';
import { errorMessage, getErrorCode } from '@/lib/errors';
import { findDistrict } from '@/lib/geo';
import { feedback } from '@/lib/haptics';
import { HOME_RADIUS_M } from '@/lib/home';
import { goBack } from '@/lib/nav';
import { queryKeys } from '@/lib/queryClient';
import { useConfig, useFlag, useStaffRole } from '@/store/remote';
import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { layout, makeStyles, spacing, useColors } from '@/theme';

const PHOTO_MAX_WIDTH = 1080;

// A quest of today, or an event someone went to. Both end in the same two photos.
type Task =
  | { kind: 'quest'; quest: ChoiceQuest; title: string; description: string; place: string | null }
  | { kind: 'event'; title: string; description: string; place: string | null; startsAt: string; endsAt: string | null };

export default function ProofScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id: string; title?: string; startsAt?: string; endsAt?: string; place?: string }>();
  const day = useChoices();
  const isAdmin = useStaffRole() === 'admin';
  const [started, setStarted] = useState(false);
  const [camera, askCamera] = useCameraPermissions();
  const [position] = useForegroundPermissions();

  const quest = day.data?.cards.find((c) => c.quest.id === params.id)?.quest;
  const task: Task | null = params.id === 'event' && params.title && params.startsAt
    ? { kind: 'event', title: params.title, description: t('events.photoText'), place: params.place ?? null, startsAt: params.startsAt, endsAt: params.endsAt ?? null }
    : quest ? { kind: 'quest', quest, title: quest.title, description: quest.description, place: quest.place ?? null } : null;

  if (!task) {
    if (day.isPending) return <LoadingView />;
    return (
      <SafeAreaView style={[styles.page, styles.message]}>
        <AppText variant="body">{t('errors.QUEST_NOT_ASSIGNED')}</AppText>
        <Button title={t('proof.backToToday')} onPress={goBack} />
      </SafeAreaView>
    );
  }
  if (!camera || !position) return <LoadingView />;

  const outside = task.kind === 'event' || !task.quest.indoor;
  const needsPosition = outside && !isAdmin;
  // Straight to the camera when there is nothing left to explain or to walk to.
  const skip = camera.granted && (!needsPosition || position.granted) && !task.place && !(task.kind === 'quest' && task.quest.latitude != null);
  if (!started && !skip) return <Intro task={task} outside={outside} onStart={() => setStarted(true)} />;

  if (!camera.granted) {
    return (
      <SafeAreaView style={[styles.page, styles.message]}>
        <AppText variant="title">{t('proof.cameraTitle')}</AppText>
        <AppText variant="body">{t('proof.cameraText')}</AppText>
        <Button title={t(camera.canAskAgain ? 'proof.cameraAllow' : 'proof.openSettings')}
          onPress={() => (camera.canAskAgain ? askCamera() : Linking.openSettings())} />
        <Button title={t('common.cancel')} variant="ghost" onPress={goBack} />
      </SafeAreaView>
    );
  }
  return <ProofFlow task={task} needsPosition={needsPosition} />;
}

function Intro({ task, outside, onStart }: { task: Task; outside: boolean; onStart: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const city = useMyProfile().data?.city_id;
  const [onTheWay, setOnTheWay] = useState(false);
  const exact = task.kind === 'quest' && task.quest.latitude != null && task.quest.longitude != null;
  const destination = exact && task.kind === 'quest'
    ? `${task.quest.latitude},${task.quest.longitude}`
    : task.place && city ? `${task.place.split(' · ')[0]}, ${t(`cities.${city}`)}, ${cities.get(city)?.country ?? ''}` : null;

  async function route() {
    if (!destination) return;
    setOnTheWay(true);
    try {
      await Linking.openURL(walkingRoute(destination, Platform.OS === 'ios'));
    } catch {
      Alert.alert(t('directions.failed'), destination);
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.topBar}>
        <IconButton icon={<X size={24} color={colors.text} />} onPress={goBack} accessibilityLabel={t('common.close')} />
      </View>
      <ScrollView contentContainerStyle={styles.intro}>
        <RevealMark size={40} />
        <AppText variant="title" style={styles.centered} accessibilityRole="header">{task.title}</AppText>
        <AppText variant="body" style={[styles.centered, { color: colors.muted }]}>{task.description}</AppText>
        <View style={styles.notes}>
          <AppText variant="secondary" style={styles.centered}>{t('proof.introPhotos')}</AppText>
          {outside ? (
            <AppText variant="secondary" style={styles.centered}>
              {exact ? t('proof.locationNote') : t('home.rule', { meters: HOME_RADIUS_M })}
            </AppText>
          ) : null}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        {destination && !onTheWay ? <Button title={t('directions.start')} onPress={route} /> : null}
        <Button title={t(destination ? 'directions.arrived' : 'proof.introCta')} variant={destination && !onTheWay ? 'ghost' : 'primary'} onPress={onStart} />
        {onTheWay ? <Button title={t('directions.again')} variant="secondary" onPress={route} /> : null}
      </View>
    </SafeAreaView>
  );
}

type Problem = { kind: 'stale' | 'unknown' | 'other'; message: string };

function ProofFlow({ task, needsPosition }: { task: Task; needsPosition: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const queryClient = useQueryClient();
  const userId = useUserId();
  const cityId = useMyProfile().data?.city_id;
  const lang = useLanguage();
  const groups = (useGroups().data ?? []).filter((g) => g.joined);
  const friends = (useFriends().data ?? []).filter((f) => f.status === 'friends');
  const tagsEnabled = useFlag('coop_tags');
  const maxTags = useConfig<number>('coop.max_tags', 3);
  const saved = useSettingsStore.getState();
  const [audience, setAudience] = useState<Audience>({ friends: saved.shareWithFriends, groups: saved.shareWithGroups });
  const [tagged, setTagged] = useState<string[]>([]);
  const [tagging, setTagging] = useState(task.kind === 'quest' && task.quest.needs_company);

  const place = task.kind === 'quest' && task.quest.latitude != null && task.quest.longitude != null
    ? { latitude: task.quest.latitude, longitude: task.quest.longitude, radius: task.quest.radius_m ?? 150 } : null;
  const { state: away, again } = useAwayCheck({ needed: needsPosition, place });

  const [step, setStep] = useState<'back' | 'front' | 'review'>('back');
  const [backUri, setBackUri] = useState<string | null>(null);
  const [frontUri, setFrontUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  // A second tap in the same frame must not start a second upload.
  const lock = useRef(false);
  // Already uploaded photos stay after an unknown result: a retry does not upload twice, and a
  // quest that did arrive keeps its photos.
  const uploaded = useRef<{ back: string; front: string } | null>(null);

  function onPhoto(uri: string) {
    setProblem(null);
    uploaded.current = null;
    if (step === 'back') {
      setBackUri(uri);
      setStep(frontUri ? 'review' : 'front');
    } else {
      setFrontUri(uri);
      setStep('review');
    }
  }

  function refresh() {
    for (const key of ['choices', 'feed', 'photoMap', 'myPhotos', 'groups', 'progress', 'profile', 'friends', 'invite', 'notifications']) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  }

  // Did it arrive although no answer came back? true / false / null (cannot tell).
  async function arrived(before: number): Promise<boolean | null> {
    try {
      const fresh = await queryClient.fetchQuery({ queryKey: queryKeys.choices(lang), queryFn: () => fetchChoices(lang, null), staleTime: 0 });
      return task.kind === 'quest' ? !!fresh.cards.find((c) => c.quest.id === task.quest.id)?.done : fresh.done > before;
    } catch {
      return null;
    }
  }

  async function onSubmit() {
    if (lock.current || !userId || !backUri || !frontUri || away.status !== 'ok') return;
    lock.current = true;
    setSubmitting(true);
    setProblem(null);
    const before = queryClient.getQueryData<{ done: number }>(queryKeys.choices(lang))?.done ?? 0;
    let saving = false;
    try {
      if (!uploaded.current) {
        setStatus(t('proof.statusUpload'));
        const [backSmall, frontSmall] = await Promise.all([resizeImage(backUri, PHOTO_MAX_WIDTH), resizeImage(frontUri, PHOTO_MAX_WIDTH / 2)]);
        const back = await uploadJpeg('proofs', userId, backSmall);
        const front = await uploadJpeg('proofs', userId, frontSmall).catch((e) => {
          deleteFiles('proofs', [back]).catch(() => {});
          throw e;
        });
        uploaded.current = { back, front };
      }
      setStatus(t('proof.statusSaving'));
      saving = true;
      const known = groups.map((g) => g.id);
      const chosen = { friends: audience.friends, groups: audience.groups.filter((id) => known.includes(id)) };
      const here = away.location;
      const proof = {
        photoBackPath: uploaded.current.back,
        photoFrontPath: uploaded.current.front,
        latitude: here?.latitude ?? null,
        longitude: here?.longitude ?? null,
        districtId: here && cityId ? findDistrict(cityId, here.latitude, here.longitude) : null,
        away: needsPosition,
        audience: chosen,
        lang,
      };
      const result = task.kind === 'quest'
        ? await completeChoice(task.quest.id, here?.accuracy ?? null, tagged, proof)
        : await completeEvent(task, proof);
      uploaded.current = null;
      // Groups with strangers are never chosen again on their own.
      useSettingsStore.getState().setAudience(chosen.friends, chosen.groups.filter((id) => groups.find((g) => g.id === id)?.kind === 'private'));
      refresh();
      router.replace({ pathname: '/quest/success', params: { result: JSON.stringify(result), photo: backUri } });
    } catch (e) {
      const code = getErrorCode(e);
      if (saving && (code === 'NETWORK' || code === null)) {
        // No answer from the server: find out what happened before saying anything.
        setStatus(t('proof.checking'));
        const there = await arrived(before);
        if (there) {
          feedback('success');
          uploaded.current = null;
          refresh();
          router.dismissAll();
          return;
        }
        if (there === null) {
          setProblem({ kind: 'unknown', message: t('proof.checkFailed') });
          return;
        }
      }
      if (uploaded.current && code !== 'NETWORK') {
        deleteFiles('proofs', [uploaded.current.back, uploaded.current.front]).catch(() => {});
        uploaded.current = null;
      }
      const stale = code === 'ALREADY_COMPLETED' || code === 'QUEST_NOT_ASSIGNED' || code === 'DAY_FULL' || code === 'EVENT_NOT_NOW';
      if (stale) refresh();
      setProblem({ kind: stale ? 'stale' : 'other', message: errorMessage(e) });
    } finally {
      lock.current = false;
      setSubmitting(false);
      setStatus(null);
    }
  }

  // Too near or no position: say it right away, before someone takes photos for nothing.
  if (away.status === 'blocked') {
    return (
      <SafeAreaView style={[styles.page, styles.message]}>
        <AppText variant="title" accessibilityRole="header">
          {t(away.reason === 'near' ? 'home.nearTitle' : away.reason === 'far' ? 'home.farTitle' : 'home.unknownTitle')}
        </AppText>
        <AppText variant="body" accessibilityLiveRegion="assertive">{away.message}</AppText>
        {away.reason === 'denied' ? <Button title={t('proof.openSettings')} onPress={() => Linking.openSettings()} /> : null}
        <Button title={t('home.again')} variant={away.reason === 'denied' ? 'secondary' : 'primary'} onPress={again} />
        <Button title={t('common.close')} variant="ghost" onPress={goBack} />
      </SafeAreaView>
    );
  }

  if (step !== 'review' || !backUri || !frontUri) {
    const front = step === 'front';
    return (
      <ProofCamera
        key={step} // a fresh camera for each side
        side={front ? 'front' : 'back'}
        step={front ? 2 : 1}
        title={task.title}
        hint={t(front ? 'proof.hintSelfie' : task.kind === 'quest' && task.quest.indoor ? 'proof.hintHome' : 'proof.hintPlace')}
        note={front || (task.kind === 'quest' && task.quest.indoor) ? undefined : t('proof.hintStrangers')}
        problem={problem?.message}
        onPhoto={onPhoto}
        onError={(e) => setProblem({ kind: 'other', message: errorMessage(e) })}
        onClose={goBack}
      />
    );
  }

  const retake = (which: 'back' | 'front') => { setProblem(null); setStep(which); };
  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.topBar}>
        <IconButton icon={<X size={24} color={colors.text} />} onPress={goBack} accessibilityLabel={t('common.close')} />
      </View>
      <ScrollView contentContainerStyle={styles.review} keyboardShouldPersistTaps="handled">
        <AppText variant="heading" style={styles.centered} accessibilityRole="header">{task.title}</AppText>
        <View style={{ alignSelf: 'center', width: '100%', maxWidth: Math.max(184, (height - 500) * 0.8) }}>
          <PhotoPair backUri={backUri} frontUri={frontUri} label={task.title} />
        </View>
        <View style={styles.row}>
          <Button title={t('proof.retakePlace')} variant="ghost" onPress={() => retake('back')} disabled={submitting} style={styles.flex} />
          <Button title={t('proof.retakeSelfie')} variant="ghost" onPress={() => retake('front')} disabled={submitting} style={styles.flex} />
        </View>
        <AudiencePicker groups={groups} value={audience} onChange={setAudience} disabled={submitting} />
        {task.kind === 'quest' && tagsEnabled && maxTags > 0 && friends.length > 0 ? (
          tagging ? <FriendTagPicker friends={friends} selected={tagged} max={maxTags} onChange={setTagged} />
            : <Button title={t('audience.tag')} variant="ghost" onPress={() => setTagging(true)} disabled={submitting} />
        ) : null}
      </ScrollView>
      <View style={[styles.footer, styles.line]}>
        {problem ? <AppText variant="bodyStrong" accessibilityLiveRegion="assertive">{problem.message}</AppText> : null}
        {status ? <AppText variant="secondary" accessibilityLiveRegion="polite">{status}</AppText> : null}
        {problem?.kind === 'stale' ? <Button title={t('proof.backToToday')} onPress={() => router.dismissAll()} /> : (
          <Button title={t(problem?.kind === 'unknown' ? 'proof.checkAgain' : away.status === 'checking' ? 'proof.statusLocation' : 'proof.send')}
            onPress={onSubmit} loading={submitting} disabled={away.status !== 'ok'} />
        )}
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { flex: 1, backgroundColor: colors.bg },
  message: { justifyContent: 'center', gap: spacing.lg, paddingHorizontal: layout.screenPadding },
  topBar: { paddingHorizontal: spacing.sm, flexDirection: 'row' },
  intro: {
    flexGrow: 1, justifyContent: 'center', alignItems: 'center', width: '100%', maxWidth: 560, alignSelf: 'center',
    padding: layout.screenPadding, gap: spacing.lg,
  },
  centered: { textAlign: 'center' },
  notes: { gap: spacing.sm, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.line },
  review: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: layout.screenPadding, paddingBottom: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  footer: {
    width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.md,
  },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
}));
