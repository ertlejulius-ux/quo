import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Alert, Linking, Platform, StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useTranslation } from 'react-i18next';

import { useFriendsMap } from '@/api/places';
import { useMyMap, useMyProfile } from '@/hooks/queries';
import { formatDate } from '@/i18n/format';
import { campuses } from '@/lib/campus';
import { cities } from '@/lib/cities';
import { walkingRoute } from '@/lib/directions';
import { useColors, useScheme } from '@/theme';

export type MapLayer = 'all' | 'mine' | 'friends';

// The city map with your places and, if they share them, your friends' places.
// `interactive` off: a still preview that lets swipes and taps pass through.
export function PlacesMap({ layer, interactive }: { layer: MapLayer; interactive: boolean }) {
  const colors = useColors();
  const scheme = useScheme();
  const { t } = useTranslation();
  const profile = useMyProfile();
  const map = useMyMap();
  const friendsMap = useFriendsMap();
  const cityId = profile.data?.city_id ?? 'vienna';
  const campus = campuses[cityId];
  const center = cities.get(cityId) ?? cities.get('vienna')!;

  // Reload when the screen is opened (e.g. right after a quest).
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

  return (
    <MapView
      key={cityId + (interactive ? '-full' : '-preview')}
      style={StyleSheet.absoluteFill}
      pointerEvents={interactive ? 'auto' : 'none'}
      scrollEnabled={interactive}
      zoomEnabled={interactive}
      rotateEnabled={interactive}
      pitchEnabled={interactive}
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
          description={t(`tiers.${p.tier}`) + ' · ' + t('map.approx')}
        />
      ))}
    </MapView>
  );
}
