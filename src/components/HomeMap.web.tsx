import { Pressable } from 'react-native';

import type { HomeMapProps } from './HomeMap';

// No map in the browser (only used for testing): a tap takes the middle of the city.
export function HomeMap({ first, onTap, label }: HomeMapProps) {
  return <Pressable accessibilityLabel={label} onPress={() => onTap(first)} style={{ flex: 1 }} />;
}
