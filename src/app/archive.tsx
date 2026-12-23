import { useTranslation } from 'react-i18next';

import { useArchive } from '@/api/photos';
import { AppText } from '@/components/AppText';
import { PhotoGrid } from '@/components/MyPhotos';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { SubScreen } from '@/components/SubScreen';

// Photos someone put away. Tap one to bring it back or delete it.
export default function ArchiveScreen() {
  const { t } = useTranslation();
  const photos = useArchive();
  return (
    <SubScreen title={t('archive.title')}>
      {photos.data?.length ? (
        <>
          <AppText variant="secondary">{t('archive.text')}</AppText>
          <PhotoGrid items={photos.data} />
        </>
      ) : photos.isPending ? <LoadingView />
        : photos.isError ? <ErrorView error={photos.error} onRetry={() => photos.refetch()} />
        : <EmptyView title={t('archive.empty')} text={t('archive.emptyText')} />}
    </SubScreen>
  );
}
