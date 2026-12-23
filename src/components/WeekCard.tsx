import { Image } from 'expo-image';
import { forwardRef } from 'react';
import { View, type ViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { WeekReview } from '@/api/choices';
import { formatDate } from '@/i18n/format';
import { rowsFor } from '@/lib/review';
import { fonts, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { RevealMark } from './marks';

type Props = { review: WeekReview; photos: string[]; city: string; width: number; onReady: () => void };

// The week as one picture in the size of a story. Exactly what is on the page is shared:
// the photos of places, no selfies, no map and no names.
export const WeekCard = forwardRef<ViewInstance, Props>(function WeekCard({ review, photos, city, width, onReady }, ref) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const monday = new Date(review.week + 'T12:00:00Z');
  const sunday = new Date(monday.getTime() + 6 * 24 * 3600_000);
  const date = (d: Date) => formatDate(d, { day: 'numeric', month: 'long' });
  const rows = rowsFor(photos.length);
  const first = rows.map((_, r) => rows.slice(0, r).reduce((sum, n) => sum + n, 0));
  return (
    <View ref={ref} collapsable={false} style={[styles.card, { width, height: (width * 16) / 9 }]}>
      <View>
        <AppText allowFontScaling={false} style={styles.title}>{t('review.cardTitle', { city })}</AppText>
        <AppText allowFontScaling={false} style={styles.soft}>{t('review.range', { from: date(monday), to: date(sunday) })}</AppText>
      </View>
      <View style={styles.photos}>
        {rows.map((count, r) => (
          <View key={r} style={styles.row}>
            {photos.slice(first[r], first[r] + count).map((uri) => (
              <Image key={uri} source={{ uri }} style={styles.photo} contentFit="cover" onLoad={onReady} onError={onReady} />
            ))}
          </View>
        ))}
      </View>
      <View style={styles.bottom}>
        <View style={styles.flex}>
          <AppText allowFontScaling={false} style={styles.fact}>{t('review.quests', { count: review.quests })}</AppText>
          <AppText allowFontScaling={false} style={styles.soft}>{t('review.days', { count: review.days })}</AppText>
        </View>
        <View style={styles.brand}>
          <RevealMark size={22} color={colors.onDeep} />
          <AppText allowFontScaling={false} style={styles.soft}>Obliko</AppText>
        </View>
      </View>
    </View>
  );
});

const useStyles = makeStyles((colors) => ({
  card: { alignSelf: 'center', borderRadius: radius.poster, overflow: 'hidden', backgroundColor: colors.accentDeep, padding: spacing.xl, gap: spacing.lg },
  title: { fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 31, letterSpacing: -0.6, color: colors.onDeep },
  soft: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, color: colors.onDeepMuted },
  photos: { flex: 1, gap: spacing.sm },
  row: { flex: 1, flexDirection: 'row', gap: spacing.sm },
  photo: { flex: 1, borderRadius: radius.control },
  bottom: { flexDirection: 'row', alignItems: 'flex-end' },
  fact: { fontFamily: fonts.headingBold, fontSize: 20, lineHeight: 25, color: colors.onDeep },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flex: { flex: 1 },
}));
