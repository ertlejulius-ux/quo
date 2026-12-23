import { useCameraPermissions } from 'expo-camera';
import { useForegroundPermissions } from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Alert, Linking, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import type { ChoiceQuest } from '@/api/choices';
import { resizeImage } from '@/api/storage';
import { AppText } from '@/components/AppText';
import { type Audience, AudiencePicker } from '@/components/AudiencePicker';
import { Button } from '@/components/Button';
import { FriendTagPicker } from '@/components/FriendTagPicker';
import { HomeSetup } from '@/components/HomeSetup';
import { IconButton } from '@/components/IconButton';
import { RevealMark } from '@/components/marks';
import { PhotoPair } from '@/components/PhotoPair';
import { ProofCamera } from '@/components/ProofCamera';
import { NoteField } from '@/components/NoteField';
import { LoadingView } from '@/components/StateViews';
import { useChoices, useGroups } from '@/hooks/choices';
import { useFriends, useLanguage, useMyProfile } from '@/hooks/queries';
import { useAwayCheck } from '@/hooks/useAwayCheck';
import { cities } from '@/lib/cities';
import { walkingRoute } from '@/lib/directions';
import { errorMessage } from '@/lib/errors';
import { findDistrict } from '@/lib/geo';
import { useHome } from '@/lib/home';
import { goBack } from '@/lib/nav';
import { OWN_QUEST, resultOf, withVisits } from '@/lib/visit';
import { finishVisit } from '@/store/outbox';
import { useConfig, useFlag } from '@/store/remote';
import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { layout, makeStyles, spacing, useColors } from '@/theme';

const PHOTO_MAX_WIDTH = 1080;
const CHECK_AGAIN = 10 * 60_000; // the position may be this old when the photos are taken

// A quest of today, or an event someone went to. Both end in the same two photos.
type Task =
  | { kind: 'quest'; quest: ChoiceQuest; title: string; description: string; place: string | null }
  | { kind: 'event'; title: string; description: string; place: string | null; startsAt: string; endsAt: string | null };

export default function ProofScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id: string; title?: string; startsAt?: string; endsAt?: string; place?: string }>();
  const day = useChoices();
  const [started, setStarted] = useState(false);
  const [camera, askCamera] = useCameraPermissions();
  const [position] = useForegroundPermissions();

  const { home } = useHome();

  // The list may change while someone is on the way. The quest they started stays.
  const found = day.data?.cards.find((c) => c.quest.id === params.id)?.quest;
  const [kept, setKept] = useState<ChoiceQuest>();
  if (found && !kept) setKept(found);
  const quest = kept ?? found;
  const task: Task | null = params.id === 'event' && params.title && params.startsAt
    ? { kind: 'event', title: params.title, description: t('events.photoText'), place: params.place ?? null, startsAt: params.startsAt, endsAt: params.endsAt ?? null }
    : quest ? { kind: 'quest', quest, title: quest.title, description: quest.id === OWN_QUEST ? t('own.text') : quest.description, place: quest.place ?? null } : null;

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
  const needsPosition = outside && !day.data?.test_mode;
  // Without a home nobody can tell whether someone is outside.
  if (needsPosition && !home) {
    return (
      <SafeAreaView style={styles.page}>
        <TopBar />
        <HomeSetup onDone={() => {}} />
      </SafeAreaView>
    );
  }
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

function TopBar({ onClose = goBack }: { onClose?: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View style={styles.topBar}>
      <IconButton icon={<X size={24} color={colors.text} />} onPress={onClose} accessibilityLabel={t('common.close')} />
    </View>
  );
}

function Intro({ task, outside, onStart }: { task: Task; outside: boolean; onStart: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { meters } = useHome();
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
      <TopBar />
      <ScrollView contentContainerStyle={styles.intro}>
        <RevealMark size={40} />
        <AppText variant="title" style={styles.centered} accessibilityRole="header">{task.title}</AppText>
        <AppText variant="body" style={[styles.centered, { color: colors.muted }]}>{task.description}</AppText>
        <View style={styles.notes}>
          <AppText variant="secondary" style={styles.centered}>{t('proof.introPhotos')}</AppText>
          {outside ? (
            <AppText variant="secondary" style={styles.centered}>
              {exact ? t('proof.locationNote') : t('home.rule', { meters })}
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

function ProofFlow({ task, needsPosition }: { task: Task; needsPosition: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const day = useChoices().data;
  const userId = useUserId();
  const cityId = useMyProfile().data?.city_id;
  const lang = useLanguage();
  const allGroups = useGroups().data;
  const groups = (allGroups ?? []).filter((g) => g.joined);
  const friends = (useFriends().data ?? []).filter((f) => f.status === 'friends');
  const tagsEnabled = useFlag('coop_tags');
  const maxTags = useConfig<number>('coop.max_tags', 3);
  const saved = useSettingsStore.getState();
  const [audience, setAudience] = useState<Audience>({ friends: saved.shareWithFriends, groups: saved.shareWithGroups });
  const [note, setNote] = useState('');
  const [tagged, setTagged] = useState<string[]>([]);
  const [tagging, setTagging] = useState(task.kind === 'quest' && task.quest.needs_company);

  const place = task.kind === 'quest' && task.quest.latitude != null && task.quest.longitude != null
    ? { latitude: task.quest.latitude, longitude: task.quest.longitude, radius: task.quest.radius_m ?? 150 } : null;
  // A quest at home does not look where the phone is at all.
  const atHome = task.kind === 'quest' && task.quest.indoor;
  const { state: away, again } = useAwayCheck({ needed: needsPosition, place, skip: atHome });

  const [step, setStep] = useState<'back' | 'front' | 'review'>('back');
  const [backUri, setBackUri] = useState<string | null>(null);
  const [frontUri, setFrontUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // When the last photo was taken. A quest done just before midnight counts for that day.
  const takenAt = useRef('');
  // A second tap in the same frame must not finish the quest twice.
  const lock = useRef(false);

  function onPhoto(uri: string) {
    takenAt.current = new Date().toISOString();
    setProblem(null);
    // Checked long ago: look again, so nobody takes the photos back at home.
    if (needsPosition && away.status === 'ok' && Date.now() - away.at > CHECK_AGAIN) again();
    if (step === 'back') {
      setBackUri(uri);
      setStep(frontUri ? 'review' : 'front');
    } else {
      setFrontUri(uri);
      setStep('review');
    }
  }

  // Counts at once. The photos follow on their own, also when there is no internet right now.
  async function onSubmit() {
    if (lock.current || !userId || !backUri || !frontUri || away.status !== 'ok') return;
    lock.current = true;
    setSubmitting(true);
    setProblem(null);
    try {
      const [back, front] = await Promise.all([resizeImage(backUri, PHOTO_MAX_WIDTH), resizeImage(frontUri, PHOTO_MAX_WIDTH / 2)]);
      // Groups not loaded (offline on a new phone): keep what was chosen before.
      const known = groups.map((g) => g.id);
      const chosen = { friends: audience.friends, groups: allGroups ? audience.groups.filter((id) => known.includes(id)) : audience.groups };
      const here = away.location;
      const visit = await finishVisit(userId, {
        at: takenAt.current,
        questId: task.kind === 'quest' ? task.quest.id : null,
        event: task.kind === 'event' ? { startsAt: task.startsAt, endsAt: task.endsAt } : null,
        title: task.title,
        minutes: day?.rules.minutes ?? 0,
        accuracy: here?.accuracy ?? null,
        tagged,
        proof: {
          latitude: here?.latitude ?? null,
          longitude: here?.longitude ?? null,
          districtId: here && cityId ? findDistrict(cityId, here.latitude, here.longitude) : null,
          away: needsPosition,
          audience: chosen,
          lang,
          note: note.trim() || undefined,
        },
        back,
        front,
      });
      // Groups with strangers are never chosen again on their own.
      useSettingsStore.getState().setAudience(chosen.friends,
        allGroups ? chosen.groups.filter((id) => groups.find((g) => g.id === id)?.kind === 'private') : saved.shareWithGroups);
      if (task.kind === 'quest' && task.quest.id === OWN_QUEST) useSettingsStore.getState().setOwnQuest(userId, null);
      const result = resultOf(visit, day && withVisits(day, [visit]));
      router.replace({ pathname: '/quest/success', params: { id: visit.id, result: JSON.stringify(result), back: backUri, front: frontUri } });
    } catch (e) {
      setProblem(errorMessage(e));
      lock.current = false;
      setSubmitting(false);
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
        problem={problem ?? undefined}
        onPhoto={onPhoto}
        onError={(e) => setProblem(errorMessage(e))}
        // Only retaking one photo: back to the two that are there, nothing is lost.
        onClose={backUri && frontUri ? () => setStep('review') : goBack}
      />
    );
  }

  const retake = (which: 'back' | 'front') => { setProblem(null); setStep(which); };
  return (
    <SafeAreaView style={styles.page}>
      <TopBar onClose={() => Alert.alert(t('proof.discardTitle'), t('proof.discardText'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('proof.discard'), style: 'destructive', onPress: goBack },
      ])} />
      <ScrollView contentContainerStyle={styles.review} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <AppText variant="heading" style={styles.centered} accessibilityRole="header">{task.title}</AppText>
        <View style={{ alignSelf: 'center', width: '100%', maxWidth: Math.max(184, (height - 500) * 0.8) }}>
          <PhotoPair backUri={backUri} frontUri={frontUri} label={task.title} />
        </View>
        <NoteField value={note} onChange={setNote} disabled={submitting}
          question={task.kind === 'event' ? t('note.event') : task.quest.question ?? t('note.other')} />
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
        {problem ? <AppText variant="bodyStrong" accessibilityLiveRegion="assertive">{problem}</AppText> : null}
        <Button title={t(away.status === 'checking' ? 'proof.statusLocation' : 'proof.send')}
          onPress={onSubmit} loading={submitting} disabled={away.status !== 'ok'} />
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
