import { Image } from 'expo-image';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useSignedUrl } from '@/hooks/queries';
import { formatDate } from '@/i18n/format';
import { TODAY } from '@/lib/nav';
import { posterText } from '@/lib/tierColors';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Pressable';

type Props = {
  day: string; // 2026-12-22
  photo?: { id: string; back: string };
  caption: 'weekday' | 'date';
  open?: boolean; // today without a quest yet: leads to the quest
};

// One day as a photo tile that fills its parent. Without a quest it stays a quiet empty tile.
export function PhotoDay({ day, photo, caption, open = false }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const url = useSignedUrl('proofs', photo?.back).data;
  const date = new Date(day + 'T12:00:00');
  const full = formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' });
  const short = caption === 'weekday' ? formatDate(date, { weekday: 'short' }).replace('.', '') : formatDate(date, { day: 'numeric', month: 'short' });
  const onPress = photo
    ? () => router.push({ pathname: '/completion/[id]', params: { id: photo.id } })
    : open ? () => router.navigate(TODAY) : undefined;
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={photo ? full : open ? t('profile.todayOpen') : t('profile.dayA11yOpen', { day: full })}
      style={[styles.tile, { backgroundColor: photo ? colors.canvas : colors.tint }, open && !photo && styles.open]}
    >
      {url ? <Image source={{ uri: url }} style={styles.image} contentFit="cover" transition={150} /> : null}
      {open && !photo ? (
        <AppText variant="bodyStrong" style={styles.openText}>{t('profile.todayOpen')}</AppText>
      ) : (
        <View style={[styles.caption, photo && styles.captionOnPhoto]}>
          <AppText variant="label" style={{ color: photo ? posterText.strong : colors.muted }}>{short}</AppText>
        </View>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  tile: { flex: 1, borderRadius: radius.control, overflow: 'hidden', justifyContent: 'flex-end' },
  open: { borderWidth: 1.5, borderColor: c.accent, justifyContent: 'center', alignItems: 'center' },
  openText: { color: c.accent, textAlign: 'center', paddingHorizontal: spacing.sm },
  image: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  caption: { alignSelf: 'flex-start', margin: spacing.xs, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.chip },
  captionOnPhoto: { backgroundColor: 'rgba(8, 8, 8, 0.55)' },
}));
