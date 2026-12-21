import { Redirect } from 'expo-router';

// On the web the map tab already is the full map.
export default function FullMapScreen() {
  return <Redirect href="/map" />;
}
