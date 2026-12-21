import { campuses } from '@/lib/campus';
import { walkingRoute } from '@/lib/directions';
import { GlassView } from 'expo-glass-effect';
import { useGlassEnabled } from '@/lib/glass';
import { useFocusEffect } from 'expo-router';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polygon } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { MapPermission } from '@/components/MapPermission';
import { ProgressBar } from '@/components/ProgressBar';
import { ErrorView } from '@/components/StateViews';
import { useMyMap, useMyProfile } from '@/hooks/queries';
import { formatNumber } from '@/i18n/format';
import {
  areaKm2,
  countCells,
  FOG_DEFAULTS,
  fogOuterRing,
  holesFromCells,
  uncoveredCells,
} from '@/lib/fog';
import { cityCenters, districtsByCity } from '@/lib/geo';
import { useConfig } from '@/store/remote';
import { layout, makeStyles, radius, spacing, useColors, useScheme } from '@/theme';

// Only YOU see this map. The city is covered by fog; every finished quest uncovers
// the area around its place. Districts are the big goal, cells the small steps.
export default function MapScreen() {
  const styles = useStyles();
  const colors = useColors();
  const scheme = useScheme();
  const glass = useGlassEnabled();
  const { t } = useTranslation();
  const profile = useMyProfile();
  const map = useMyMap();
  const cityId = profile.data?.city_id ?? 'vienna';
  const campus = campuses[cityId];
  const [showDistricts, setShowDistricts] = useState(false);

  const cellSizeM = useConfig('map.cell_size_m', FOG_DEFAULTS.cellSizeM);
  const radiusCells = useConfig('map.reveal_radius_cells', FOG_DEFAULTS.radiusCells);

  // Reload when the tab is opened (e.g. right after a quest).
  const { refetch } = map;
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  const center = cityCenters[cityId] ?? cityCenters.vienna;
  // The account map contains all trips. Only cut fog holes inside this city's polygon.
  const places = useMemo(() => (map.data?.places ?? []).filter(p =>
    Math.abs(p.latitude - center.latitude) < 1.15 && Math.abs(p.longitude - center.longitude) < 1.15
  ), [map.data?.places, center]);

  const fog = useMemo(() => {
    const opts = { cellSizeM, radiusCells, refLatitude: center.latitude };
    const rows = uncoveredCells(places, opts);
    const cells = countCells(rows);
    return { holes: holesFromCells(rows, opts), cells, km2: areaKm2(cells, opts) };
  }, [places, cellSizeM, radiusCells, center.latitude]);

  const districts = districtsByCity[cityId] ?? [];
  const discovered = useMemo(
    () => new Set(map.data?.discovered_district_ids ?? []),
    [map.data?.discovered_district_ids],
  );
  const discoveredCount = districts.filter((d) => discovered.has(d.properties.id)).length;

  // Start where the last quest was, or in the middle of the city.
  const last = places.find(p => Math.abs(p.latitude - center.latitude) < 0.1 && Math.abs(p.longitude - center.longitude) < 0.14);
  const initialRegion = {
    latitude: last?.latitude ?? center.latitude,
    longitude: last?.longitude ?? center.longitude,
    latitudeDelta: last ? 0.04 : 0.12,
    longitudeDelta: last ? 0.04 : 0.12,
  };

  return (
    <View style={styles.container}>
      <MapView key={cityId}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        userInterfaceStyle={scheme}
        accessibilityLabel={t('map.a11y', { cells: fog.cells })}
      >
        {/* The fog: one big area with holes where you have been. */}
        <Polygon
          coordinates={fogOuterRing(center)}
          holes={fog.holes}
          fillColor={`${colors.bg}${places.length ? 'E0' : '66'}`}
          strokeColor="transparent"
          strokeWidth={0}
        />
        {campus && <Marker coordinate={{latitude:campus.latitude,longitude:campus.longitude}}
          title={campus.target} description={t('directions.start')} pinColor={colors.brand}
          onCalloutPress={()=>Linking.openURL(walkingRoute(campus.latitude+','+campus.longitude,Platform.OS==='ios')).catch(()=>Alert.alert(t('directions.failed')))} />}
        {places.map((p) => (
          <Marker
            key={p.completion_id}
            coordinate={{ latitude: p.latitude, longitude: p.longitude }}
            pinColor={colors.warm}
            title={t(`tiers.${p.tier}`)}
          />
        ))}
      </MapView>

      <SafeAreaView edges={['top']} style={styles.overlay} pointerEvents="box-none">
        <View style={[styles.panel, glass && { backgroundColor: 'transparent', borderWidth: 0 }]}>
          {glass && <GlassView pointerEvents="none" colorScheme={scheme} glassEffectStyle="regular"
            style={{ position: 'absolute', inset: 0, borderRadius: 24 }} />}
          <Pressable
            onPress={() => setShowDistricts((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showDistricts }}
            style={styles.toggle}
          >
            <AppText variant="label">{showDistricts ? t('map.hideDistricts') : !districts.length ? t(`cities.${cityId}`) : t('map.districts', { count: discoveredCount, total: districts.length })}</AppText>
            {showDistricts ? (
              <ChevronUp size={16} color={colors.muted} />
            ) : (
              <ChevronDown size={16} color={colors.muted} />
            )}
          </Pressable>
          {showDistricts ? (
            <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ gap: spacing.sm }}>
          {places.length > 0 ? (
            <AppText variant="secondary">
              {t('map.stats', { cells: formatNumber(fog.cells), km: formatNumber(fog.km2, { maximumFractionDigits: 1 }) })}
            </AppText>
          ) : (
            <AppText variant="secondary">{t('map.fogHint')}</AppText>
          )}
          {districts.length > 0 && <>
          <View style={styles.progressRow}>
            <View style={styles.flex}>
              <ProgressBar
                value={districts.length ? discoveredCount / districts.length : 0}
                height={6}
                accessibilityLabel={t('map.districts', { count: discoveredCount, total: districts.length })}
              />
            </View>
            <AppText variant="label">{t('map.districts', { count: discoveredCount, total: districts.length })}</AppText>
          </View>
            <View style={styles.chips}>
              {districts.map((d) => (
                <Chip
                  key={d.properties.id}
                  label={`${d.properties.number}. ${d.properties.name}`}
                  tone={discovered.has(d.properties.id) ? 'olive' : 'outline'}
                />
              ))}
            </View>
            </>}
            <AppText variant="label">{t('map.approx')}</AppText>
            <AppText variant="label">{t('map.privateHint')}</AppText>
            <MapPermission />
            </ScrollView>
          ) : null}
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    justifyContent: 'space-between',
    minHeight: layout.minTouchSize,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
}));
