import { GlassView } from 'expo-glass-effect';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { shareDelayHours, useFriendsMap, usePlaceSharing } from '@/api/places';
import { AppText } from '@/components/AppText';
import { MapPermission } from '@/components/MapPermission';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ErrorView } from '@/components/StateViews';
import { useMyMap, useMyProfile } from '@/hooks/queries';
import { formatDate } from '@/i18n/format';
import { campuses } from '@/lib/campus';
import { cities } from '@/lib/cities';
import { walkingRoute } from '@/lib/directions';
import { useGlassEnabled } from '@/lib/glass';
import { layout, makeStyles, radius, spacing, useColors, useScheme } from '@/theme';

type Layer = 'all' | 'mine' | 'friends';

// A normal map of the city. Your own places are always yours alone. Places of
// friends only appear when they chose to share them (the server filters).
export default function MapScreen() {
  const styles = useStyles();
  const colors = useColors();
  const scheme = useScheme();
  const glass = useGlassEnabled();
  const { t } = useTranslation();
  const profile = useMyProfile();
  const map = useMyMap();
  const friendsMap = useFriendsMap();
  const sharing = usePlaceSharing();
  const [layer, setLayer] = useState<Layer>('all');
  const cityId = profile.data?.city_id ?? 'vienna';
  const campus = campuses[cityId];
  const center = cities.get(cityId) ?? cities.get('vienna')!;

  // Reload when the tab is opened (e.g. right after a quest).
  const refetchMine = map.refetch;
  const refetchFriends = friendsMap.refetch;
  useFocusEffect(
    useCallback(() => {
      refetchMine();
      refetchFriends();
    }, [refetchMine, refetchFriends]),
  );

  const mine = useMemo(() => (layer === 'friends' ? [] : (map.data?.places ?? [])), [layer, map.data?.places]);
  const friends = useMemo(() => (layer === 'mine' ? [] : (friendsMap.data ?? [])), [layer, friendsMap.data]);

  // Start where the last quest was, or in the middle of the city.
  const last = map.data?.places.find(
    (p) => Math.abs(p.latitude - center.latitude) < 0.1 && Math.abs(p.longitude - center.longitude) < 0.14,
  );
  const initialRegion = {
    latitude: last?.latitude ?? center.latitude,
    longitude: last?.longitude ?? center.longitude,
    latitudeDelta: last ? 0.04 : 0.12,
    longitudeDelta: last ? 0.04 : 0.12,
  };
  const day = (date: string) => formatDate(new Date(date + 'T12:00:00Z'), { day: 'numeric', month: 'short' });
  const hours = shareDelayHours();

  return (
    <View style={styles.container}>
      <MapView
        key={cityId}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        userInterfaceStyle={scheme}
        accessibilityLabel={t('map.a11y')}
      >
        {campus && (
          <Marker
            coordinate={{ latitude: campus.latitude, longitude: campus.longitude }}
            title={campus.target}
            description={t('directions.start')}
            pinColor={colors.brand}
            onCalloutPress={() =>
              Linking.openURL(walkingRoute(campus.latitude + ',' + campus.longitude, Platform.OS === 'ios')).catch(() =>
                Alert.alert(t('directions.failed')),
              )
            }
          />
        )}
        {mine.map((p) => (
          <Marker
            key={p.completion_id}
            coordinate={{ latitude: p.latitude, longitude: p.longitude }}
            pinColor={colors.accent}
            title={t(`tiers.${p.tier}`)}
            description={day(p.quest_date)}
          />
        ))}
        {friends.map((p) => (
          <Marker
            key={p.completion_id}
            coordinate={{ latitude: p.latitude, longitude: p.longitude }}
            pinColor={colors.warm}
            title={t('map.friendPlace', { name: p.display_name, date: day(p.quest_date) })}
            description={t(`tiers.${p.tier}`)}
          />
        ))}
      </MapView>

      <SafeAreaView edges={['top']} style={styles.overlay} pointerEvents="box-none">
        <View style={[styles.panel, glass && { backgroundColor: 'transparent', borderWidth: 0 }]}>
          {glass && (
            <GlassView
              pointerEvents="none"
              colorScheme={scheme}
              glassEffectStyle="regular"
              style={{ position: 'absolute', inset: 0, borderRadius: 24 }}
            />
          )}
          <SegmentedControl
            value={layer}
            onChange={setLayer}
            options={[
              { value: 'all', label: t('map.all') },
              { value: 'mine', label: t('map.mine') },
              { value: 'friends', label: t('map.friends') },
            ]}
          />
          <AppText variant="secondary">
            {t('map.summary', { mine: map.data?.places.length ?? 0, friends: friendsMap.data?.length ?? 0 })}
          </AppText>
          {layer === 'friends' && friendsMap.data && friendsMap.data.length === 0 ? (
            <AppText variant="label">{t('map.emptyFriends')}</AppText>
          ) : null}
          {sharing.data ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/settings')}
              style={styles.hint}
            >
              <AppText variant="label" style={styles.flex}>
                {sharing.data.enabled ? t('map.sharingOn', { hours }) : t('map.sharingOff')}
              </AppText>
              <AppText variant="label" style={{ color: colors.accent }}>{t('map.settings')}</AppText>
            </Pressable>
          ) : null}
          <MapPermission />
        </View>
        {map.isError ? (
          <View style={styles.panel}>
            <ErrorView error={map.error} onRetry={() => map.refetch()} />
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  overlay: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.md,
    gap: spacing.sm,
  },
  hint: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.minTouchSize },
}));
