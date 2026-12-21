import { Image } from 'expo-image';
import { forwardRef } from 'react';
import { View, type ViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fonts, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { RevealMark } from './marks';

type Props = {
  xp: number;
  streak: number;
  headline?: string; // e.g. "30 days in a row"
  inviteCode?: string | null;
  // Only set when the person picked their own photo on purpose.
  photoUri?: string | null;
};

// The picture people can post. By default it holds no photo and no place:
// the wordmark, the reward, the streak and the opening mark. A photo appears only
// when it was chosen. Never a map, coordinates, names of friends or signed links.
// Size 4:5 so it works for Instagram feed and stories.
export const ShareCard = forwardRef<ViewInstance, Props>(function ShareCard(
  { xp, streak, headline, inviteCode, photoUri },
  ref,
) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={styles.photo} contentFit="cover" />
      ) : (
        <View style={[styles.photo, styles.markArea]}>
          <RevealMark size={96} color={colors.onDeep} />
        </View>
      )}
      <View style={styles.body}>
        <View style={styles.top}>
          <RevealMark size={26} color={colors.onDeep} />
          {headline ? <AppText style={styles.headline}>{headline}</AppText> : null}
        </View>
        <View style={styles.row}>
          <AppText style={styles.xp}>+{xp} XP</AppText>
          <AppText style={styles.streak}>{t('share.cardStreak', { count: streak })}</AppText>
        </View>
        {inviteCode ? <AppText style={styles.invite}>{t('share.cardInvite', { code: inviteCode })}</AppText> : null}
      </View>
    </View>
  );
});

const useStyles = makeStyles((colors) => ({
  card: {
    width: 300,
    aspectRatio: 4 / 5,
    alignSelf: 'center',
    borderRadius: radius.cardLarge,
    overflow: 'hidden',
    backgroundColor: colors.accentDeep,
  },
  photo: { width: '100%', height: '58%' },
  markArea: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentDeep },
  body: {
    flex: 1,
    padding: spacing.lg,
    justifyContent: 'space-between',
  },
  top: { gap: spacing.xs },
  brand: {
    fontFamily: fonts.headingBold,
    fontSize: 20,
    lineHeight: 24,
    color: colors.onDeep,
  },
  headline: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.onDeepMuted,
  },
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  xp: {
    fontFamily: fonts.headingBold,
    fontSize: 32,
    lineHeight: 38,
    color: colors.onDeep,
  },
  streak: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 20, color: colors.onDeepMuted },
  invite: { fontFamily: fonts.body, fontSize: 11, lineHeight: 14, color: colors.onDeepMuted },
}));
