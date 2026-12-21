import { Linking } from 'react-native';
import { campuses } from '@/lib/campus';
import { walkingRoute } from '@/lib/directions';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { MapPermission } from '@/components/MapPermission';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useLanguage, useMyMap, useMyProfile } from '@/hooks/queries';
import { formatNumber } from '@/i18n/format';
import { cities } from '@/lib/cities';
import { areaKm2, countCells, FOG_DEFAULTS, uncoveredCells } from '@/lib/fog';
import { useConfig } from '@/store/remote';

export default function WebMap() {
  const { t } = useTranslation();
  const de = useLanguage() === 'de';
  const profile = useMyProfile();
  const map = useMyMap();
  const [loadCity, setLoadCity] = useState('');
  const cellSizeM = useConfig('map.cell_size_m', FOG_DEFAULTS.cellSizeM);
  const radiusCells = useConfig('map.reveal_radius_cells', FOG_DEFAULTS.radiusCells);
  const city = cities.get(profile.data?.city_id ?? '');
  if (profile.isError) return <ErrorView error={profile.error} onRetry={() => profile.refetch()} />;
  if (!city || map.isPending) return <LoadingView />;
  const { latitude: lat, longitude: lng } = city;
  const campus = campuses[city.id];
  const target = campus ? campus.latitude + ',' + campus.longitude : '';
  const options = { cellSizeM, radiusCells, refLatitude: lat };
  const places = map.data?.places.filter(p => Math.abs(p.latitude-lat)<1.15 && Math.abs(p.longitude-lng)<1.15) ?? [];
  const count = countCells(uncoveredCells(places, options));
  // Only a public city bounding box is sent after the explicit click. Never transmit private markers.
  const box = [lng-0.085, lat-0.055, lng+0.085, lat+0.055].join(',');
  return <Screen title={t(`cities.${city.id}`)} onRefresh={() => map.refetch()}>
    {map.isError ? <ErrorView error={map.error} onRetry={() => map.refetch()} /> : (
      <AppText variant="heading">{count ? t('map.stats', { cells: formatNumber(count), km: formatNumber(areaKm2(count, options), {maximumFractionDigits: 1}) }) : t('map.fogHint')}</AppText>
    )}
    {loadCity === city.id ? (
      <iframe title={t('map.title')} referrerPolicy="no-referrer" style={{ width:'100%', height:'52vh', border:0, borderRadius:16 }}
        src={'https://www.openstreetmap.org/export/embed.html?layer=mapnik&bbox=' + encodeURIComponent(box) + (target ? "&marker=" + encodeURIComponent(target) : "")} />
    ) : <Button title={de ? 'Stadtplan von OpenStreetMap laden' : 'Load city map from OpenStreetMap'} onPress={() => setLoadCity(city.id)} />}
    {campus && <Button variant="secondary" title={campus.target + ' · ' + t('directions.start')} onPress={()=>Linking.openURL(walkingRoute(target,false))} />}
    <MapPermission />
  </Screen>;
}
