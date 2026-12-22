import type { ConfigContext, ExpoConfig } from 'expo/config';

// Adds settings that come from environment variables to app.json.
//
// EAS_PROJECT_ID              (set by `npx eas-cli init`, see docs/ADMIN.md)
//   -> over-the-air updates (EAS Update) and push notifications
// GOOGLE_MAPS_ANDROID_API_KEY (only for Android builds, not for Expo Go)
export default ({ config }: ConfigContext): ExpoConfig => {
  const mapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  const projectId = process.env.EAS_PROJECT_ID || config.extra?.eas?.projectId;
  return {
    ...config,
    name: config.name ?? 'App',
    slug: config.slug ?? 'tagesquest',
    updates: {
      ...config.updates,
      ...(projectId ? { url: `https://u.expo.dev/${projectId}` } : {}),
    },
    extra: {
      ...config.extra,
      eas: { ...config.extra?.eas, ...(projectId ? { projectId } : {}) },
    },
    plugins: [
      ...(config.plugins ?? []),
      ...(mapsKey ? [['react-native-maps', { androidGoogleMapsApiKey: mapsKey }] as [string, object]] : []),
    ],
  };
};
