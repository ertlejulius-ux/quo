import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useChoices, useWeekReview } from '@/hooks/choices';
import { lastWeek, reviewDay } from '@/lib/review';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Pressable';

// On Sunday the week in photos is ready, on Monday it is still there.
export function ReviewHint() {
  const today = useChoices().data?.date; // the day in Vienna
  const day = today ? reviewDay(today) : null;
  return today && day ? <Hint week={day === 'monday' ? lastWeek(today) : null} /> : null;
}

function Hint({ week }: { week: string | null }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const review = useWeekReview(week).data;
  if (!review?.photos.length) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/share', params: { tab: 'week', ...(week ? { week } : {}) } })}
      style={({ pressed }) => [styles.hint, pressed && { opacity: 0.6 }]}>
      <AppText variant="secondary" style={styles.flex}>{t(week ? 'review.hintLast' : 'review.hint')}</AppText>
      <ChevronRight size={16} color={colors.muted} />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  hint: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: layout.minTouchSize,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.control, backgroundColor: colors.tint,
  },
}));
