import { Image } from 'expo-image';
import { Flame } from 'lucide-react-native';
import { forwardRef } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, fonts, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Props = {
  photoUri?: string | null;
  questTitle: string;
  streak: number;
  xp: number;
  inviteCode?: string | null;
  headline?: string; // e.g. "30 days in a row"
};

// The picture people post in their story. Never shows a location.
// Size 4:5 so it works for Instagram feed and stories.
export const ShareCard = forwardRef<ViewInstance, Props>(function ShareCard(
  { photoUri, questTitle, streak, xp, inviteCode, headline },
  ref,
) {
  const { t } = useTranslation();
  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={styles.photo} contentFit="cover" />
      ) : (
        <View style={[styles.photo, styles.photoEmpty]} />
      )}
      <View style={styles.body}>
        <AppText style={styles.brand}>quo</AppText>
        {headline ? <AppText style={styles.headline}>{headline}</AppText> : null}
        <AppText style={styles.title} numberOfLines={3}>
          {questTitle}
        </AppText>
        <View style={styles.row}>
          <View style={styles.pill}>
            <Flame size={16} color={colors.terracotta} />
            <AppText style={styles.pillText}>{t('share.cardStreak', { count: streak })}</AppText>
          </View>
          <View style={styles.pill}>
            <AppText style={styles.pillText}>+{xp} XP</AppText>
          </View>
        </View>
        {inviteCode ? (
          <AppText style={styles.invite}>{t('share.cardInvite', { code: inviteCode })}</AppText>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    width: 300,
    aspectRatio: 4 / 5,
    alignSelf: 'center',
    borderRadius: radius.cardLarge,
    overflow: 'hidden',
    backgroundColor: colors.oliveDark,
  },
  photo: { width: '100%', height: '55%' },
  photoEmpty: { backgroundColor: colors.olive },
  body: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.xs,
    justifyContent: 'space-between',
  },
  brand: {
    fontFamily: fonts.headingBold,
    fontSize: 18,
    lineHeight: 22,
    color: colors.clayLight,
  },
  headline: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.clayLight,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  title: {
    fontFamily: fonts.headingBold,
    fontSize: 20,
    lineHeight: 24,
    color: colors.sand,
  },
  row: { flexDirection: 'row', gap: spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.sand,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  pillText: { fontFamily: fonts.bodySemiBold, fontSize: 13, lineHeight: 18, color: colors.ink },
  invite: { fontFamily: fonts.body, fontSize: 11, lineHeight: 14, color: colors.clayLight },
});
