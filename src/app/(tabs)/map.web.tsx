import { useState } from 'react';
import { Linking } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useFriendsMap } from '@/api/places';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { MapPermission } from '@/components/MapPermission';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useMyMap, useMyProfile } from '@/hooks/queries';
import { campuses } from '@/lib/campus';
import { cities } from '@/lib/cities';
import { walkingRoute } from '@/lib/directions';

// The web version shows a public city map. Private places are never sent to the map provider.
export default function WebMap() {
  const { t } = useTranslation();
  const profile = useMyProfile();
  const map = useMyMap();
  const friends = useFriendsMap();
  const [loadCity, setLoadCity] = useState('');
  const city = cities.get(profile.data?.city_id ?? '');
  if (profile.isError) return <ErrorView error={profile.error} onRetry={() => profile.refetch()} />;
  if (!city || map.isPending) return <LoadingView />;
  const { latitude: lat, longitude: lng } = city;
  const campus = campuses[city.id];
  const target = campus ? campus.latitude + ',' + campus.longitude : '';
  // Only a public city bounding box is sent after the explicit click.
  const box = [lng - 0.085, lat - 0.055, lng + 0.085, lat + 0.055].join(',');
  return (
    <Screen title={t(`cities.${city.id}`)} onRefresh={() => map.refetch()}>
      {map.isError ? (
        <ErrorView error={map.error} onRetry={() => map.refetch()} />
      ) : (
        <AppText variant="heading">
          {t('map.summary', { mine: map.data?.places.length ?? 0, friends: friends.data?.length ?? 0 })}
        </AppText>
      )}
      {loadCity === city.id ? (
        <iframe
          title={t('map.a11y')}
          referrerPolicy="no-referrer"
          style={{ width: '100%', height: '52vh', border: 0, borderRadius: 16 }}
          src={
            'https://www.openstreetmap.org/export/embed.html?layer=mapnik&bbox=' +
            encodeURIComponent(box) +
            (target ? '&marker=' + encodeURIComponent(target) : '')
          }
        />
      ) : (
        <Button title={t('map.loadCity')} onPress={() => setLoadCity(city.id)} />
      )}
      {campus && (
        <Button
          variant="secondary"
          title={campus.target + ' · ' + t('directions.start')}
          onPress={() => Linking.openURL(walkingRoute(target, false))}
        />
      )}
      <MapPermission />
    </Screen>
  );
}
