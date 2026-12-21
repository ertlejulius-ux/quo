import { router } from 'expo-router';
import { Maximize2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { shareDelayHours, useFriendsMap, usePlaceSharing } from '@/api/places';
import { AppText } from '@/components/AppText';
import { GlassSurface } from '@/components/GlassSurface';
import { MapPermission } from '@/components/MapPermission';
import { type MapLayer, PlacesMap } from '@/components/PlacesMap';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ErrorView } from '@/components/StateViews';
import { useMyMap } from '@/hooks/queries';
import { useGlassEnabled } from '@/lib/glass';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

// The map tab: a framed preview with room around it, so a swipe anywhere on the
// page still goes to the next tab. Tap the preview to open the real map.
export default function MapScreen() {
  const styles = useStyles();
  const colors = useColors();
  const glass = useGlassEnabled();
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const map = useMyMap();
  const friendsMap = useFriendsMap();
  const sharing = usePlaceSharing();
  const [layer, setLayer] = useState<MapLayer>('all');
  const hours = shareDelayHours();

  return (
    <Screen title={t('tabs.map')} onRefresh={() => Promise.all([map.refetch(), friendsMap.refetch()])}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('map.open')}
        accessibilityHint={t('map.openHint')}
        onPress={() => router.push({ pathname: '/map-full', params: { layer } })}
        style={[styles.frame, { height: Math.max(260, Math.min(460, height * 0.48)) }]}
      >
        <PlacesMap layer={layer} interactive={false} />
        <View style={[styles.open, !glass && styles.openSolid]} pointerEvents="none">
          {glass ? <GlassSurface radius={20} /> : null}
          <Maximize2 size={15} color={colors.text} />
          <AppText variant="label">{t('map.open')}</AppText>
        </View>
      </Pressable>

      <SegmentedControl
        value={layer}
        onChange={setLayer}
        options={[
          { value: 'all', label: t('map.all') },
          { value: 'mine', label: t('map.mine') },
          { value: 'friends', label: t('map.friends') },
        ]}
      />
      <AppText variant="secondary" style={styles.center}>
        {t('map.summary', { mine: map.data?.places.length ?? 0, friends: friendsMap.data?.length ?? 0 })}
      </AppText>
      {layer === 'friends' && friendsMap.data && friendsMap.data.length === 0 ? (
        <AppText variant="label" style={styles.center}>{t('map.emptyFriends')}</AppText>
      ) : null}
      {sharing.data ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/settings')} style={styles.hint}>
          <AppText variant="label" style={styles.flex}>
            {sharing.data.enabled ? t('map.sharingOn', { hours }) : t('map.sharingOff')}
          </AppText>
          <AppText variant="label" style={{ color: colors.accent }}>{t('map.settings')}</AppText>
        </Pressable>
      ) : null}
      <MapPermission />
      {map.isError ? <ErrorView error={map.error} onRetry={() => map.refetch()} /> : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  frame: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  open: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    borderRadius: 20,
  },
  openSolid: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  center: { textAlign: 'center' },
  flex: { flex: 1 },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchSize,
    paddingHorizontal: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.tint,
  },
}));
