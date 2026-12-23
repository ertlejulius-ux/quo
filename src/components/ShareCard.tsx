import { Image } from 'expo-image';
import { forwardRef } from 'react';
import { View, type ViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fonts, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { RevealMark } from './marks';

type Props = {
  title: string; // the quest
  city: string;
  inviteCode?: string | null;
  // Only set when the person picked their own photo on purpose.
  photoUri?: string | null;
};

// The picture people can post. By default it holds no photo and no place:
// the opening mark, the quest and the city. A photo appears only
// when it was chosen. Never a map, coordinates, names of friends or signed links.
// Size 4:5 so it works for Instagram feed and stories.
export const ShareCard = forwardRef<ViewInstance, Props>(function ShareCard(
  { title, city, inviteCode, photoUri },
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
          <AppText style={styles.headline}>{city}</AppText>
        </View>
        <AppText style={styles.quest} numberOfLines={3}>{title}</AppText>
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
  headline: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.onDeepMuted,
  },
  quest: { fontFamily: fonts.headingBold, fontSize: 24, lineHeight: 28, color: colors.onDeep },
  invite: { fontFamily: fonts.body, fontSize: 11, lineHeight: 14, color: colors.onDeepMuted },
}));
