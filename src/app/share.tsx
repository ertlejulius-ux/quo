import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Images, Palette, Share2, SmilePlus } from 'lucide-react-native';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Easing, ScrollView, useWindowDimensions, View, type ViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useCompletion } from '@/api/photos';
import { getSignedUrls } from '@/api/storage';
import type { CityId } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ModalHeader } from '@/components/ModalHeader';
import { Pressable } from '@/components/Pressable';
import { SegmentedControl } from '@/components/SegmentedControl';
import { CARD, CardFrame, DayCard, type DayLook, dayLooks, WeekCard, type WeekLook, weekLooks } from '@/components/ShareCards';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { useChoices, useWeekReview } from '@/hooks/choices';
import { useMyProfile, useSignedUrl } from '@/hooks/queries';
import { formatDate } from '@/i18n/format';
import { fileUri } from '@/lib/draftFiles';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { pickPhotos } from '@/lib/review';
import { shareViewAsImage } from '@/lib/share';
import { cardColors, posterText } from '@/lib/tierColors';
import { viennaDay } from '@/lib/visit';
import { useOutbox } from '@/store/outbox';
import { useFlag } from '@/store/remote';
import { useUserId } from '@/store/session';
import { layout, makeStyles, spacing, useColors } from '@/theme';

type Params = {
  tab?: 'day' | 'week';
  week?: string; // a Monday, for last week
  id?: string; // one photo of any day
  quest?: string; // which quest of today comes first
  // Right after a quest: the photos are still on the phone.
  visit?: string; title?: string; back?: string; front?: string;
};

const colorList = Object.values(cardColors);
const RAIL = 60;

// The day in Vienna, also without internet.
function useToday() {
  const [now] = useState(() => viennaDay(Date.now()));
  return useChoices().data?.date ?? now;
}

// Your day or your week as a picture for a story, with a preview of exactly what is shared.
export default function ShareScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const params = useLocalSearchParams<Params>();
  const [tab, setTab] = useState<'day' | 'week'>(params.tab === 'week' ? 'week' : 'day');
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <ModalHeader title={t('share.title')} />
        {params.id ? null : (
          <SegmentedControl value={tab} onChange={(next) => { feedback('tick'); setTab(next); }}
            options={[{ value: 'day', label: t('share.day') }, { value: 'week', label: t('share.week') }]} />
        )}
      </View>
      {params.id ? <SavedPhoto id={params.id} /> : tab === 'day' ? <Day {...params} /> : <Week week={params.week ?? null} />}
    </SafeAreaView>
  );
}

// ---------- The day ----------

type Item = { key: string; title: string; files?: { back: string; front: string } }; // files: still on this phone

function Day({ visit, title, back, front, quest }: Params) {
  const { t } = useTranslation();
  const user = useUserId();
  const today = useToday();
  const review = useWeekReview(null);
  const waiting = useOutbox((s) => s.waiting);
  const arrived = useOutbox((s) => (visit ? s.results[visit]?.completion_id : undefined));
  const [picked, setPicked] = useState<string | null>(null);

  // Photos on the phone first: they are there without internet.
  const fresh: Item[] = visit && back && front ? [{ key: visit, title: title ?? '', files: { back, front } }] : [];
  const local: Item[] = waiting
    .filter((w) => w.userId === user && !w.failed && w.id !== visit && viennaDay(Date.parse(w.at)) === today)
    .map((w) => ({ key: w.id, title: w.title, files: { back: fileUri(w.files.back), front: fileUri(w.files.front) } }));
  const saved = (review.data?.photos ?? []).filter((p) => p.day === today && p.id !== arrived).reverse();
  const items: Item[] = [...fresh, ...local.reverse(), ...saved.map((p): Item => ({ key: p.id, title: p.title }))];
  const found = items.findIndex((i) => (picked ? i.key === picked : i.title === quest));
  const at = Math.max(0, found);
  const item = items[at];

  // Asked for one quest and its photo is not here: never show another one in its place.
  if (quest && !picked && found < 0 && item) {
    return review.isPending || review.isFetching ? <LoadingView />
      : review.isError ? <ErrorView error={review.error} onRetry={() => review.refetch()} />
      : <EmptyView title={t('share.gone')} text={t('share.goneText')} />;
  }

  if (!item) {
    return review.isPending || review.isFetching ? <LoadingView />
      : review.isError ? <ErrorView error={review.error} onRetry={() => review.refetch()} />
      : <EmptyView title={t('share.emptyDay')} text={t('share.emptyDayText')} />;
  }
  const next = items.length > 1 ? () => setPicked(items[(at + 1) % items.length].key) : undefined;
  return item.files
    ? <DayStage key={item.key} title={item.title} today photo={item.files.back} selfie={item.files.front} onNext={next} />
    : <SavedPhoto key={item.key} id={item.key} fallback={item.title} onNext={next} />;
}

// A photo that is on the server.
function SavedPhoto({ id, fallback, onNext }: { id: string; fallback?: string; onNext?: () => void }) {
  const { t } = useTranslation();
  const today = useToday();
  const post = useCompletion(id);
  const mine = post.data?.is_own ? post.data : null; // only your own photos
  const back = useSignedUrl('proofs', mine?.back);
  const front = useSignedUrl('proofs', mine?.front);
  const error = post.error ?? back.error ?? front.error;
  const retry = () => { void post.refetch(); if (mine) { void back.refetch(); void front.refetch(); } };
  if (error) return <ErrorView error={error} onRetry={retry} />;
  if (post.data && !mine) return <EmptyView title={t('errors.NOT_FOUND')} />;
  if (!mine || !back.data || !front.data) return <LoadingView />;
  return <DayStage title={mine.title ?? fallback ?? ''} today={mine.day === today} date={mine.day} from={mine.city} photo={back.data} selfie={front.data} onNext={onNext} />;
}

// `date` is the day of the quest, `from` its city. Both are only there for saved photos.
type DayStageProps = { title: string; today: boolean; date?: string; from?: CityId | null; photo: string; selfie: string; onNext?: () => void };

function DayStage({ title, today, date, from, photo, selfie, onNext }: DayStageProps) {
  const { t } = useTranslation();
  const day = useChoices().data;
  const home = useMyProfile().data?.city_id ?? day?.city_id;
  const city = from ?? home;
  const [withSelfie, setWithSelfie] = useState(false);
  const label = !today && date ? formatDate(new Date(date + 'T12:00:00Z'), { day: 'numeric', month: 'long' })
    : city ? t('share.today', { city: t(`cities.${city}`) }) : t('share.todayOnly');
  const kind = day?.cards.find((c) => c.quest.title === title)?.kind;
  return (
    <Stage
      looks={dayLooks}
      startColor={cardColors[kind ?? 'city']}
      needs={withSelfie ? [photo, selfie] : [photo]}
      card={(look, color, props) => <DayCard {...props} look={look} color={color} title={title} label={label} photo={photo} selfie={withSelfie ? selfie : null} />}
      toolCount={onNext ? 2 : 1}
      tools={
        <>
          <Tool icon={SmilePlus} label={t('share.selfie')} on={withSelfie} onPress={() => setWithSelfie((v) => !v)} />
          {onNext ? <Tool icon={Images} label={t('share.other')} onPress={onNext} /> : null}
        </>
      }
    />
  );
}

// ---------- The week ----------

function Week({ week }: { week: string | null }) {
  const { t } = useTranslation();
  const review = useWeekReview(week);
  const home = useMyProfile().data?.city_id;
  // The city the week happened in, also after moving.
  const city = review.data?.photos.at(-1)?.city ?? home;
  const paths = useMemo(() => pickPhotos(review.data?.photos ?? []).map((p) => p.back), [review.data]);
  const urls = useQuery({
    queryKey: ['weekPhotos', paths],
    queryFn: () => getSignedUrls('proofs', paths),
    enabled: paths.length > 0,
    staleTime: 50 * 60_000,
  });
  const photos = paths.map((p) => urls.data?.[p]).filter((u): u is string => !!u);
  if (review.isPending || (paths.length > 0 && urls.isPending)) return <LoadingView />;
  if (review.isError) return <ErrorView error={review.error} onRetry={() => review.refetch()} />;
  if (urls.isError) return <ErrorView error={urls.error} onRetry={() => urls.refetch()} />;
  if (!photos.length) return <EmptyView title={t('review.empty')} text={t('review.emptyText')} />;
  return (
    <Stage
      looks={weekLooks}
      startColor={cardColors.city}
      needs={photos}
      card={(look, color, props) => <WeekCard {...props} look={look} color={color} review={review.data} photos={photos} city={city ? t(`cities.${city}`) : ''} />}
    />
  );
}

// ---------- Preview, looks and the button ----------

type CardProps = { ref?: React.Ref<ViewInstance>; onLoad?: (uri: string) => void; onError?: () => void };
type StageProps<L extends DayLook | WeekLook> = {
  looks: L[];
  startColor: string;
  needs: string[]; // photos that have to be there before it can be shared
  card: (look: L, color: string, props: CardProps) => ReactNode;
  tools?: ReactNode;
  toolCount?: number;
};

function Stage<L extends DayLook | WeekLook>({ looks, startColor, needs, card, tools, toolCount = 0 }: StageProps<L>) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const shareEnabled = useFlag('share_cards');
  const view = useRef<ViewInstance>(null);
  const [look, setLook] = useState<L>(looks[0]);
  const [color, setColor] = useState(startColor);
  const [loaded, setLoaded] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  // As big as fits next to the looks.
  const free = height - insets.top - insets.bottom - 210;
  const size = Math.max(180, Math.min(width - 2 * layout.screenPadding - RAIL - spacing.lg, (free * CARD.width) / CARD.height, 420));
  // The looks get smaller on a small phone, so nothing has to be scrolled.
  const small = Math.max(24, Math.min(RAIL - 10, (((free - (toolCount + 1) * 74) / looks.length - 14) * CARD.width) / CARD.height));
  const ready = needs.every((uri) => loaded.includes(uri));

  function show(next: L) {
    if (next === look) return;
    feedback('tick');
    setLoaded([]); // a new card loads its photos again
    setLook(next);
  }
  const nextColor = () => setColor(colorList[(colorList.indexOf(color) + 1) % colorList.length]);

  async function onShare() {
    setBusy(true);
    try {
      await shareViewAsImage(view);
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ScrollView contentContainerStyle={styles.stage} alwaysBounceVertical={false}>
        <Appear key={look}>
          <View accessible accessibilityRole="image" accessibilityLabel={t('share.preview', { look: t(`share.looks.${look as DayLook}`) })}>
            <CardFrame width={size} corner={24}>
              {card(look, color, { ref: view, onLoad: (uri) => setLoaded((l) => (l.includes(uri) ? l : [...l, uri])), onError: () => setFailed(true) })}
            </CardFrame>
          </View>
        </Appear>
        <View style={styles.rail}>
          <View style={styles.looks} accessibilityRole="radiogroup">
            {looks.map((l) => (
              <Pressable key={l} accessibilityRole="radio" accessibilityState={{ checked: l === look }} accessibilityLabel={t(`share.looks.${l as DayLook}`)}
                onPress={() => show(l)} style={[styles.look, l === look && { borderColor: colors.text }]}>
                <View pointerEvents="none"><CardFrame width={small} corner={8}>{card(l, color, {})}</CardFrame></View>
              </Pressable>
            ))}
          </View>
          <Tool icon={Palette} label={t('share.color')} fill={color} onPress={nextColor} />
          {tools}
        </View>
      </ScrollView>
      {shareEnabled ? (
        <View style={styles.footer}>
          {failed && !ready ? <AppText variant="secondary" style={styles.centered} accessibilityLiveRegion="polite">{t('share.noPhoto')}</AppText> : null}
          <Button title={t('share.button')} icon={<Share2 size={18} color={colors.onDeep} />} onPress={() => void onShare()} loading={busy} disabled={!ready} />
        </View>
      ) : null}
    </>
  );
}

function Tool({ icon: Icon, label, on, fill, onPress }: { icon: typeof Images; label: string; on?: boolean; fill?: string; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable accessibilityRole={on === undefined ? 'button' : 'switch'} accessibilityState={on === undefined ? undefined : { checked: on }} accessibilityLabel={label}
      onPress={() => { feedback('tick'); onPress(); }} style={({ pressed }) => [styles.tool, pressed && { opacity: 0.6 }]}>
      <View style={[styles.round, { backgroundColor: fill ?? (on ? colors.text : colors.tint) }]}>
        <Icon size={20} color={fill ? posterText.strong : on ? colors.bg : colors.text} />
      </View>
      <AppText variant="label" style={styles.toolText} numberOfLines={1}>{label}</AppText>
    </Pressable>
  );
}

function Appear({ children }: { children: ReactNode }) {
  const calm = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => {
    const animation = Animated.timing(shown, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [shown]);
  return (
    <Animated.View style={{ opacity: shown, transform: [{ scale: shown.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }}>
      {children}
    </Animated.View>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: layout.screenPadding, gap: spacing.xs },
  stage: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg, paddingVertical: spacing.md },
  rail: { width: RAIL, alignItems: 'center', gap: spacing.md },
  looks: { gap: spacing.xs },
  look: { padding: 3, borderRadius: 13, borderWidth: 2, borderColor: 'transparent' },
  tool: { width: RAIL + 12, alignItems: 'center', gap: 3 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  toolText: { fontSize: 11, lineHeight: 14 },
  centered: { textAlign: 'center' },
  footer: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: layout.screenPadding, paddingVertical: spacing.md, gap: spacing.sm },
}));
