import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker, Polygon } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { ErrorView } from '@/components/StateViews';
import { useMyMap, useMyProfile } from '@/hooks/queries';
import { cityCenters, districtsByCity } from '@/lib/geo';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

// Only YOU see this map. Nobody else gets your places.
export default function MapScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const profile = useMyProfile();
  const map = useMyMap();
  const cityId = profile.data?.city_id ?? 'vienna';

  // Reload when the tab is opened (e.g. right after a quest).
  const { refetch } = map;
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  const districts = districtsByCity[cityId];
  const discovered = useMemo(
    () => new Set(map.data?.discovered_district_ids ?? []),
    [map.data?.discovered_district_ids],
  );
  const discoveredHere = districts.filter((d) => discovered.has(d.properties.id)).length;
  const center = cityCenters[cityId];

  return (
    <View style={styles.container}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...center, latitudeDelta: 0.12, longitudeDelta: 0.12 }}
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        userInterfaceStyle="light"
        accessibilityLabel={t('map.a11y', { places: map.data?.places.length ?? 0 })}
      >
        {districts.map((d) => {
          const isDiscovered = discovered.has(d.properties.id);
          const fill = isDiscovered ? 'rgba(86,99,47,0.28)' : 'rgba(107,99,88,0.06)';
          const stroke = isDiscovered ? colors.accent : 'rgba(107,99,88,0.35)';
          const g = d.geometry;
          if (g.type === 'Polygon') {
            return (
              <Polygon
                key={d.properties.id}
                coordinates={g.coordinates[0].map(([lng, lat]) => ({ latitude: lat, longitude: lng }))}
                fillColor={fill}
                strokeColor={stroke}
                strokeWidth={1}
              />
            );
          }
          if (g.type === 'MultiPolygon') {
            return g.coordinates.map((poly, i) => (
              <Polygon
                key={`${d.properties.id}-${i}`}
                coordinates={poly[0].map(([lng, lat]) => ({ latitude: lat, longitude: lng }))}
                fillColor={fill}
                strokeColor={stroke}
                strokeWidth={1}
              />
            ));
          }
          // Placeholder data: show a circle around the district center.
          return (
            <Circle
              key={d.properties.id}
              center={{ latitude: g.coordinates[1], longitude: g.coordinates[0] }}
              radius={cityId === 'vienna' ? 700 : 450}
              fillColor={fill}
              strokeColor={stroke}
              strokeWidth={1}
            />
          );
        })}

        {(map.data?.places ?? []).map((p) => (
          <Marker
            key={p.completion_id}
            coordinate={{ latitude: p.latitude, longitude: p.longitude }}
            pinColor={colors.warm}
            title={t(`tiers.${p.tier}`)}
          />
        ))}
      </MapView>

      <SafeAreaView edges={['top']} style={styles.overlay} pointerEvents="box-none">
        <View style={styles.panel}>
          <AppText variant="title" accessibilityRole="header">
            {t('map.title')}
          </AppText>
          <AppText variant="secondary">
            {t('map.summary', {
              places: map.data?.places.length ?? 0,
              districts: discoveredHere,
              total: districts.length,
            })}
          </AppText>
          <AppText variant="label">{t('map.privateHint')}</AppText>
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
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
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
    padding: spacing.lg,
    gap: spacing.xs,
  },
}));
