import type { Ref } from 'react';
import MapView, { type Region } from 'react-native-maps';

import { useScheme } from '@/theme';

export type HomeMapHandle = { animateToRegion: (region: Region, duration?: number) => void };
export type HomeMapProps = {
  ref: Ref<HomeMapHandle>;
  first: Region;
  onMove: (region: Region) => void;
  onTap: (place: { latitude: number; longitude: number }) => void;
  label: string;
};

export function HomeMap({ ref, first, onMove, onTap, label }: HomeMapProps) {
  const scheme = useScheme();
  return (
    <MapView
      ref={ref as Ref<MapView>}
      style={{ flex: 1 }}
      initialRegion={first}
      onRegionChangeComplete={onMove}
      onPress={(e) => onTap(e.nativeEvent.coordinate)}
      rotateEnabled={false}
      pitchEnabled={false}
      toolbarEnabled={false}
      showsUserLocation
      userInterfaceStyle={scheme}
      accessibilityLabel={label}
    />
  );
}
