import { router } from 'expo-router';
import { Maximize2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { GlassSurface } from '@/components/GlassSurface';
import { type MapLayer, PlacesMap } from '@/components/PlacesMap';
import { Screen } from '@/components/Screen';
import { ErrorView } from '@/components/StateViews';
import { useFriendsMap } from '@/api/places';
import { usePhotoMap } from '@/hooks/choices';
import { feedback } from '@/lib/haptics';
import { useGlassEnabled } from '@/lib/glass';
import { makeStyles, spacing, useColors, radius } from '@/theme';

const layers: MapLayer[] = ['all', 'mine', 'friends'];

// The map tab is only map: a framed preview filling the page that lets sideways swipes
// through to the next tab. Small glass controls sit on it. Tap the map to open it full screen.
export default function MapScreen() {
  const styles = useStyles();
  const colors = useColors();
  const glass = useGlassEnabled();
  const { t } = useTranslation();
  const map = usePhotoMap();
  const friends = useFriendsMap().data;
  const [layer, setLayer] = useState<MapLayer>('all');
  const people = new Set(friends?.map((p) => p.user_id)).size;
  const line = layer === 'friends' ? (!friends ? null : people ? t('map.friendsCount', { count: people }) : t('map.emptyFriends'))
    : !map.data ? null : map.data.places_in_city ? t('success.places', { count: map.data.places_in_city, city: t(`cities.${map.data.city_id}`) })
    // Photos from another city are on the map too: only say what is missing here.
    : map.data.places.length ? t('map.emptyCity', { city: t(`cities.${map.data.city_id}`) }) : t('map.empty');
  const openFull = () => router.push({ pathname: '/map-full', params: { layer } });

  return (
    <Screen scroll={false} bleed title={t('tabs.map')}>
      <View style={styles.frame}>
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
          {glass ? <GlassSurface radius={16} /> : null}
          {layers.map((value) => {
            const selected = value === layer;
            return (
              <Pressable
                key={value}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                hitSlop={{ top: 8, bottom: 8 }}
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

        <Pressable accessibilityRole="button" accessibilityLabel={t('map.open')} onPress={openFull} hitSlop={4}
          style={[styles.open, !glass && styles.solid]}>
          {glass ? <GlassSurface radius={18} /> : null}
          <Maximize2 size={16} color={colors.text} />
        </Pressable>

        {line ? (
          <View style={[styles.count, !glass && styles.solid]} pointerEvents="none">
            {glass ? <GlassSurface radius={20} /> : null}
            <AppText variant="bodyStrong">{line}</AppText>
          </View>
        ) : null}
      </View>

      {map.isError ? <ErrorView error={map.error} onRetry={() => map.refetch()} /> : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  frame: {
    flex: 1,
    borderRadius: radius.poster,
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
    borderRadius: 16, // frame 28 minus inset 12
  },
  chip: { paddingHorizontal: spacing.md, minHeight: 30, justifyContent: 'center', borderRadius: 13 }, // 16 minus padding 3
  open: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    position: 'absolute', left: spacing.md, bottom: spacing.md, maxWidth: '90%', minHeight: 40, justifyContent: 'center',
    paddingHorizontal: spacing.lg, borderRadius: 20,
  },
  solid: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
}));
