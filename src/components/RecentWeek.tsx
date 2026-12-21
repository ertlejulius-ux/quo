import { Image } from 'expo-image';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { fetchRecentPhotos, type RecentPhoto } from '@/api/eventSubmissions';
import { plusDays } from '@/api/vienna';
import { formatDate } from '@/i18n/format';
import { useSignedUrl } from '@/hooks/queries';
import { useUserId } from '@/store/session';
import { makeStyles, spacing, useColors, radius } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Pressable';
import { SectionLabel } from './SectionLabel';

// The last seven days as seven small tiles: your photo where you did a quest, an empty
// tile where you did not. Fits the fixed profile page without scrolling.
export function RecentWeek({ today }: { today: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const uid = useUserId();
  const photos = useQuery({ queryKey: ['recentPhotos', uid, today], queryFn: () => fetchRecentPhotos(7), enabled: !!uid });
  const days = Array.from({ length: 7 }, (_, i) => plusDays(today, i - 6));
  return (
    <View style={styles.wrap}>
      <SectionLabel title={t('profile.lastWeek')} />
      <View style={styles.row}>
        {days.map((day) => {
          const photo = photos.data?.find((p) => p.day === day);
          return <Tile key={day} day={day} photo={photo} />;
        })}
      </View>
    </View>
  );
}

function Tile({ day, photo }: { day: string; photo?: RecentPhoto }) {
  const styles = useStyles();
  const colors = useColors();
  const url = useSignedUrl('proofs', photo?.back).data;
  const label = formatDate(new Date(day + 'T12:00:00'), { weekday: 'narrow' });
  return (
    <View style={styles.cell}>
      <Pressable disabled={!photo} accessibilityRole={photo ? 'button' : undefined}
        accessibilityLabel={formatDate(new Date(day + 'T12:00:00'), { weekday: 'long', day: 'numeric', month: 'long' })}
        onPress={() => photo && router.push({ pathname: '/completion/[id]', params: { id: photo.id } })}
        style={[styles.tile, { backgroundColor: photo ? colors.canvas : colors.tint }]}>
        {url ? <Image source={{ uri: url }} style={styles.image} contentFit="cover" transition={150} /> : null}
      </Pressable>
      <AppText variant="label" style={styles.muted}>{label}</AppText>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  wrap: { gap: spacing.sm, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: c.line },
  row: { flexDirection: 'row', gap: 6 },
  cell: { flex: 1, alignItems: 'center', gap: 4 },
  tile: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.thumb, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  muted: { color: c.muted },
}));
