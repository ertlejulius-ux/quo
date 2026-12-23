import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useTranslation } from 'react-i18next';

import type { PhotoPlace } from '@/api/choices';
import { useFriendsMap } from '@/api/places';
import { getSignedUrls } from '@/api/storage';
import { usePhotoMap } from '@/hooks/choices';
import { useMyProfile } from '@/hooks/queries';
import { formatDate } from '@/i18n/format';
import { regionFor } from '@/lib/mapRegion';
import { cities } from '@/lib/cities';
import { makeStyles, useColors, useScheme } from '@/theme';

export type MapLayer = 'all' | 'mine' | 'friends';

const PICTURES = 60; // the newest ones as pictures, older ones as a dot
const day = (date: string) => formatDate(new Date(date + 'T12:00:00Z'), { day: 'numeric', month: 'short' });

// The city map with your photos where you took them and, if they share them, friends' places.
// `interactive` off: a still preview that lets swipes and taps pass through.
export function PlacesMap({ layer, interactive }: { layer: MapLayer; interactive: boolean }) {
  const colors = useColors();
  const scheme = useScheme();
  const { t } = useTranslation();
  const cityId = useMyProfile().data?.city_id ?? 'vienna';
  const map = usePhotoMap();
  const friendsMap = useFriendsMap();
  const center = cities.get(cityId) ?? cities.get('vienna')!;

  // Reload when the screen is opened (e.g. right after a quest).
  const refetchMine = map.refetch;
  const refetchFriends = friendsMap.refetch;
  useFocusEffect(useCallback(() => { void refetchMine(); void refetchFriends(); }, [refetchMine, refetchFriends]));

  const mine = useMemo(() => (layer === 'friends' ? [] : (map.data?.places ?? [])), [layer, map.data?.places]);
  const friends = useMemo(() => (layer === 'mine' ? [] : (friendsMap.data ?? [])), [layer, friendsMap.data]);
  const paths = useMemo(() => mine.slice(0, PICTURES).map((p) => p.photo), [mine]);
  const urls = useQuery({
    queryKey: ['mapPhotos', paths],
    queryFn: () => getSignedUrls('proofs', paths),
    enabled: paths.length > 0,
    staleTime: 50 * 60_000,
  }).data;

  // Start where the last quest was, or in the middle of the city.
  const last = map.data?.places.find((p) => Math.abs(p.latitude - center.latitude) < 0.1 && Math.abs(p.longitude - center.longitude) < 0.14);
  const delta = last ? 0.04 : 0.12;

  // "Friends" and "mine" show every place of that kind, however far apart. "All" is the city.
  const view = useRef<MapView>(null);
  const start = { latitude: last?.latitude ?? center.latitude, longitude: last?.longitude ?? center.longitude, latitudeDelta: delta, longitudeDelta: delta };
  const wanted = (layer === 'all' ? null : regionFor(layer === 'mine' ? mine : friends)) ?? start;
  const key = [layer, wanted.latitude, wanted.longitude, wanted.latitudeDelta, wanted.longitudeDelta].join();
  const shown = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!ready || shown.current === key) return;
    // New photos on the same view do not move a map someone is looking around on.
    const moved = shown.current?.split(',')[0] === layer && interactive;
    shown.current = key;
    if (!moved) view.current?.animateToRegion(wanted, 450);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);

  if (map.isPending) return null; // so the map can start at the right place
  return (
    <MapView
      ref={view}
      key={cityId + (interactive ? '-full' : '-preview')}
      onMapReady={() => setReady(true)}
      style={StyleSheet.absoluteFill}
      pointerEvents={interactive ? 'auto' : 'none'}
      scrollEnabled={interactive}
      zoomEnabled={interactive}
      rotateEnabled={interactive}
      pitchEnabled={interactive}
      initialRegion={start}
      showsPointsOfInterests={false}
      toolbarEnabled={false}
      userInterfaceStyle={scheme}
      accessibilityLabel={t('map.a11y')}
    >
      {mine.map((p) => <PhotoMarker key={p.completion_id} place={p} url={urls?.[p.photo]} />)}
      {friends.map((p) => (
        <Marker
          key={p.completion_id}
          coordinate={{ latitude: p.latitude, longitude: p.longitude }}
          pinColor={colors.warm}
          title={t('map.friendPlace', { name: p.display_name, date: day(p.quest_date) })}
          description={t('map.approx')}
        />
      ))}
    </MapView>
  );
}

function PhotoMarker({ place, url }: { place: PhotoPlace; url?: string }) {
  const styles = useStyles();
  // Android draws the marker once; it has to look again until the picture is there.
  const [loaded, setLoaded] = useState(false);
  return (
    <Marker
      coordinate={{ latitude: place.latitude, longitude: place.longitude }}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={!!url && !loaded}
      accessibilityLabel={`${place.title}, ${day(place.day)}`}
      onPress={() => router.push({ pathname: '/completion/[id]', params: { id: place.completion_id } })}
    >
      {url ? (
        <View style={styles.photo}>
          <Image source={{ uri: url }} style={styles.image} contentFit="cover" onLoad={() => setLoaded(true)} onError={() => setLoaded(true)} />
        </View>
      ) : <View style={styles.dot} />}
    </Marker>
  );
}

const useStyles = makeStyles((colors) => ({
  photo: { width: 52, height: 52, borderRadius: 14, padding: 3, backgroundColor: colors.onDeep },
  image: { flex: 1, borderRadius: 11 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: colors.onDeep, backgroundColor: colors.brand },
}));
