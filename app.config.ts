import type { ConfigContext, ExpoConfig } from 'expo/config';

// Adds settings that come from environment variables to app.json.
// The Google Maps key is only needed for Android builds (not for Expo Go).
// Set it as an EAS environment variable: GOOGLE_MAPS_ANDROID_API_KEY
export default ({ config }: ConfigContext): ExpoConfig => {
  const mapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  return {
    ...config,
    name: config.name ?? 'Quo',
    slug: config.slug ?? 'quo',
    plugins: [
      ...(config.plugins ?? []),
      ...(mapsKey ? [['react-native-maps', { androidGoogleMapsApiKey: mapsKey }] as [string, object]] : []),
    ],
  };
};
