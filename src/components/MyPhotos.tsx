import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useMyPhotos } from '@/api/photos';
import { feedHours } from '@/api/places';
import { makeStyles, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { PhotoDay } from './PhotoDay';
import { SectionLabel } from './SectionLabel';
import { ErrorView, LoadingView } from './StateViews';

// The diary: every photo you took, newest first. Lives in the scrolling profile details.
export function MyPhotos() {
  const styles = useStyles();
  const { t } = useTranslation();
  const photos = useMyPhotos();
  const items = photos.data?.pages.flat() ?? [];
  return (
    <View style={styles.wrap}>
      <SectionLabel title={t('profile.photosTitle')} />
      <AppText variant="secondary">
        {photos.isSuccess && !items.length ? t('profile.photosEmpty') : t('profile.photosNote', { hours: feedHours() })}
      </AppText>
      {photos.isPending ? <LoadingView /> : null}
      {photos.isError && !items.length ? <ErrorView error={photos.error} onRetry={() => photos.refetch()} /> : null}
      <View style={styles.grid}>
        {items.map((photo) => (
          <View key={photo.id} style={styles.cell}>
            <PhotoDay day={photo.day} photo={photo} caption="date" />
          </View>
        ))}
      </View>
      {photos.hasNextPage ? (
        <Button title={t('feed.loadMore')} variant="ghost" loading={photos.isFetchingNextPage} onPress={() => photos.fetchNextPage()} />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  wrap: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', columnGap: '2%', rowGap: spacing.sm },
  cell: { width: '32%', aspectRatio: 3 / 4 },
}));
