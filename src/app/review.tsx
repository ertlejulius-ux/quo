import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Share2 } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View, type ViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { getSignedUrls } from '@/api/storage';
import { Button } from '@/components/Button';
import { ModalHeader } from '@/components/ModalHeader';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { WeekCard } from '@/components/WeekCard';
import { useWeekReview } from '@/hooks/choices';
import { useMyProfile } from '@/hooks/queries';
import { pickPhotos } from '@/lib/review';
import { shareViewAsImage } from '@/lib/share';
import { useFlag } from '@/store/remote';
import { layout, makeStyles, spacing, useColors } from '@/theme';

// The week in photos, ready to share. Opens on Sunday from Today, or any day from "your week".
export default function ReviewScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const { week } = useLocalSearchParams<{ week?: string }>();
  const review = useWeekReview(week ?? null);
  const city = useMyProfile().data?.city_id;
  const shareEnabled = useFlag('share_cards');
  const card = useRef<ViewInstance>(null);
  const [loaded, setLoaded] = useState(0);
  const [sharing, setSharing] = useState(false);
  const paths = useMemo(() => pickPhotos(review.data?.photos ?? []).map((p) => p.back), [review.data]);
  const urls = useQuery({
    queryKey: ['weekPhotos', paths],
    queryFn: () => getSignedUrls('proofs', paths),
    enabled: paths.length > 0,
    staleTime: 50 * 60_000,
  });
  const photos = paths.map((p) => urls.data?.[p]).filter((u): u is string => !!u);
  const size = Math.min(width - 2 * layout.screenPadding, 420, ((height - 230) * 9) / 16);

  async function onShare() {
    setSharing(true);
    try {
      await shareViewAsImage(card, t('review.message', { count: review.data?.quests ?? 0 }));
    } finally {
      setSharing(false);
    }
  }

  const waiting = review.isPending || (paths.length > 0 && urls.isPending);
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}><ModalHeader title={t('review.title')} /></View>
      {waiting ? <LoadingView />
        : review.isError ? <ErrorView error={review.error} onRetry={() => review.refetch()} />
        : urls.isError ? <ErrorView error={urls.error} onRetry={() => urls.refetch()} />
        : !photos.length ? <EmptyView title={t('review.empty')} text={t('review.emptyText')} />
        : (
          <>
            <ScrollView contentContainerStyle={styles.content}>
              <WeekCard ref={card} review={review.data} photos={photos} city={city ? t(`cities.${city}`) : ''} width={size} onReady={() => setLoaded((n) => n + 1)} />
            </ScrollView>
            {shareEnabled ? (
              <View style={styles.footer}>
                <Button title={t('share.title')} icon={<Share2 size={18} color={colors.onDeep} />} onPress={() => void onShare()} loading={sharing} disabled={loaded < photos.length} />
              </View>
            ) : null}
          </>
        )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: layout.screenPadding },
  content: { flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.md },
  footer: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: layout.screenPadding, paddingVertical: spacing.md },
}));
