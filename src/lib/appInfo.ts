import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

// Version of the installed app (from the store build) and the platform name.
// Used by the server for "please update" and for feature switches per platform.
export const appVersion = Constants.expoConfig?.version ?? '0.0.0';
export const platform: 'ios' | 'android' | 'web' =
  Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';

// Short text for the settings footer, e.g. "1.0.0 · production · 3f2a1c9".
export function versionLabel(): string {
  const parts = [appVersion];
  if (Updates.isEnabled && Updates.channel) parts.push(Updates.channel);
  if (Updates.isEnabled && Updates.updateId && !Updates.isEmbeddedLaunch) {
    parts.push(Updates.updateId.slice(0, 7));
  }
  return parts.join(' · ');
}

// The EAS project id is needed for push tokens and over-the-air updates.
export function easProjectId(): string | null {
  const fromConfig = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas
    ?.projectId;
  return fromConfig ?? Constants.easConfig?.projectId ?? null;
}
