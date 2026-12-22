import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { fetchRecentPhotos } from '@/api/eventSubmissions';
import { plusDays } from '@/api/vienna';
import { useUserId } from '@/store/session';
import { makeStyles, spacing } from '@/theme';

import { PhotoDay } from './PhotoDay';
import { SectionLabel } from './SectionLabel';

// The last seven days as photos, today first: two large, five small. Fills whatever
// height is left, so the fixed profile page never needs to scroll.
export function RecentWeek({ today }: { today: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const uid = useUserId();
  const photos = useQuery({ queryKey: ['recentPhotos', uid, today], queryFn: () => fetchRecentPhotos(7), enabled: !!uid && !!today });
  if (!today) return null;
  const days = Array.from({ length: 7 }, (_, i) => plusDays(today, -i));
  const tile = (day: string) => (
    <PhotoDay key={day} day={day} caption="weekday" photo={photos.data?.find((p) => p.day === day)}
      open={day === today && photos.isSuccess} />
  );
  return (
    <View style={styles.wrap}>
      <SectionLabel title={t('profile.week')} />
      <View style={styles.large}>{days.slice(0, 2).map(tile)}</View>
      <View style={styles.small}>{days.slice(2).map(tile)}</View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  wrap: { flex: 1, gap: spacing.sm },
  large: { flex: 5, flexDirection: 'row', gap: spacing.sm },
  small: { flex: 2, flexDirection: 'row', gap: spacing.sm },
}));
