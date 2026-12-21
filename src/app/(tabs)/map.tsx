import { router } from 'expo-router';
import { Maximize2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { shareDelayHours, useFriendsMap, usePlaceSharing } from '@/api/places';
import { AppText } from '@/components/AppText';
import { GlassSurface } from '@/components/GlassSurface';
import { MapPermission } from '@/components/MapPermission';
import { type MapLayer, PlacesMap } from '@/components/PlacesMap';
import { Screen } from '@/components/Screen';
import { ErrorView } from '@/components/StateViews';
import { useMyMap } from '@/hooks/queries';
import { feedback } from '@/lib/haptics';
import { useGlassEnabled } from '@/lib/glass';
import { makeStyles, spacing, useColors } from '@/theme';

const layers: MapLayer[] = ['all', 'mine', 'friends'];

// The map tab is mostly map: a framed preview that lets sideways swipes through
// to the next tab. Small glass controls sit on it. Tap the map to open it full screen.
export default function MapScreen() {
  const styles = useStyles();
  const colors = useColors();
  const glass = useGlassEnabled();
  const { t } = useTranslation();
  const map = useMyMap();
  const friendsMap = useFriendsMap();
  const sharing = usePlaceSharing();
  const [layer, setLayer] = useState<MapLayer>('all');
  const hours = shareDelayHours();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Fills the page between the top and the tab bar, leaving room for one line of info.
  const mapHeight = Math.max(320, height - insets.top - insets.bottom - 250);
  const openFull = () => router.push({ pathname: '/map-full', params: { layer } });

  return (
    <Screen title={t('tabs.map')} onRefresh={() => Promise.all([map.refetch(), friendsMap.refetch()])}>
      <View style={[styles.frame, { height: mapHeight }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('map.open')}
          accessibilityHint={t('map.openHint')}
          onPress={openFull}
          style={styles.fill}
        >
          <PlacesMap layer={layer} interactive={false} />
        </Pressable>

        <View style={[styles.chips, !glass && styles.solid]} accessibilityRole="tablist">
          {glass ? <GlassSurface radius={18} /> : null}
          {layers.map((value) => {
            const selected = value === layer;
            return (
              <Pressable
                key={value}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => { if (!selected) feedback('tick'); setLayer(value); }}
                style={[styles.chip, selected && { backgroundColor: colors.brand }]}
              >
                <AppText variant="label" style={{ color: selected ? colors.onDeep : colors.text }}>
                  {t(`map.${value}`)}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <Pressable accessibilityRole="button" accessibilityLabel={t('map.open')} onPress={openFull}
          style={[styles.open, !glass && styles.solid]}>
          {glass ? <GlassSurface radius={18} /> : null}
          <Maximize2 size={16} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.info}>
        <AppText variant="label" style={styles.muted}>
          {t('map.summary', { mine: map.data?.places.length ?? 0, friends: friendsMap.data?.length ?? 0 })}
          {layer === 'friends' && friendsMap.data?.length === 0 ? ' · ' + t('map.emptyFriends') : ''}
        </AppText>
        {sharing.data ? (
          <AppText variant="label" accessibilityRole="link" onPress={() => router.push('/settings')} style={styles.muted}>
            {sharing.data.enabled ? t('map.sharingOn', { hours }) : t('map.sharingOff')}{' '}
            <AppText variant="label" style={{ color: colors.accent }}>{t('map.settings')}</AppText>
          </AppText>
        ) : null}
      </View>
      <MapPermission />
      {map.isError ? <ErrorView error={map.error} onRetry={() => map.refetch()} /> : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  frame: {
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  fill: { flex: 1 },
  chips: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    flexDirection: 'row',
    padding: 3,
    borderRadius: 18,
  },
  chip: { paddingHorizontal: spacing.md, minHeight: 30, justifyContent: 'center', borderRadius: 15 },
  open: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solid: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  info: { alignItems: 'center', gap: 2 },
  muted: { color: colors.muted, textAlign: 'center' },
}));
