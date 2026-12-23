import { router } from 'expo-router';
import { Archive, ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { type MyPhoto, useArchive, useMyPhotos } from '@/api/photos';
import { feedHours } from '@/api/places';
import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { PhotoDay } from './PhotoDay';
import { Pressable } from './Pressable';
import { SectionLabel } from './SectionLabel';
import { ErrorView, LoadingView } from './StateViews';

// The diary: every photo you took, newest first. Lives in the scrolling profile details.
export function MyPhotos() {
  const styles = useStyles();
  const { t } = useTranslation();
  const photos = useMyPhotos();
  const colors = useColors();
  const items = photos.data?.pages.flat() ?? [];
  const archived = useArchive().data?.length ?? 0;
  return (
    <View style={styles.wrap}>
      <SectionLabel title={t('profile.photosTitle')} />
      <AppText variant="secondary">
        {photos.isSuccess && !items.length ? t('profile.photosEmpty') : t('profile.photosNote', { hours: feedHours() })}
      </AppText>
      {photos.isPending ? <LoadingView /> : null}
      {photos.isError && !items.length ? <ErrorView error={photos.error} onRetry={() => photos.refetch()} /> : null}
      <PhotoGrid items={items} />
      {photos.hasNextPage ? (
        <Button title={t('feed.loadMore')} variant="ghost" loading={photos.isFetchingNextPage} onPress={() => photos.fetchNextPage()} />
      ) : null}
      {archived ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/archive')} style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
          <Archive size={20} color={colors.accent} />
          <AppText variant="bodyStrong" style={styles.flex}>{t('archive.title')}</AppText>
          <AppText variant="secondary">{archived}</AppText>
          <ChevronRight size={18} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function PhotoGrid({ items }: { items: MyPhoto[] }) {
  const styles = useStyles();
  return (
    <View style={styles.grid}>
      {items.map((photo) => (
        <View key={photo.id} style={styles.cell}>
          <PhotoDay day={photo.day} photo={photo} caption="date" />
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: layout.minTouchSize + 10, borderTopWidth: 1, borderTopColor: colors.line },
  wrap: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', columnGap: '2%', rowGap: spacing.sm },
  cell: { width: '32%', aspectRatio: 3 / 4 },
}));
