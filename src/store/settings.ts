import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { changeLanguage, getDeviceLanguage, type LanguageCode } from '@/i18n';

export type LanguageSetting = 'system' | LanguageCode;
export type ThemeMode = 'system' | 'light' | 'dark';

export type HapticMode = 'strong' | 'soft' | 'off';

export type HomePosition = { latitude: number; longitude: number };

type SettingsState = {
  haptics: HapticMode;
  setHaptics: (haptics: HapticMode) => void;
  language: LanguageSetting;
  themeMode: ThemeMode;
  remindersEnabled: boolean;
  remindersAsked: boolean; // offered once, after the first quest
  tourSeenBy: string | null; // account that has seen the tour on this phone
  homes: Record<string, HomePosition>; // by account. Never leaves the phone.
  shareWithFriends: boolean; // the last choice in the photo review
  shareWithGroups: string[]; // private groups only, city groups are chosen every time
  setHome: (userId: string, home: HomePosition | null) => void;
  setAudience: (friends: boolean, groups: string[]) => void;
  setLanguage: (language: LanguageSetting) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setRemindersEnabled: (enabled: boolean) => void;
  setRemindersAsked: () => void;
  setTourSeen: (userId: string) => void;
};

// Small settings saved on the phone (survive app restarts).
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      haptics: 'strong',
      setHaptics: (haptics) => set({ haptics }),
      language: 'system',
      themeMode: 'dark',
      remindersEnabled: false,
      remindersAsked: false,
      tourSeenBy: null,
      homes: {},
      shareWithFriends: true,
      shareWithGroups: [],
      setHome: (userId, home) => set(({ homes }) => {
        const { [userId]: _old, ...others } = homes;
        return { homes: home ? { ...others, [userId]: home } : others };
      }),
      setAudience: (shareWithFriends, shareWithGroups) => set({ shareWithFriends, shareWithGroups }),
      setLanguage: (language) => {
        set({ language });
        applyLanguage(language);
      },
      setThemeMode: (themeMode) => {
        set({ themeMode });
        applyThemeMode(themeMode);
      },
      setRemindersEnabled: (remindersEnabled) => set({ remindersEnabled }),
      setRemindersAsked: () => set({ remindersAsked: true }),
      setTourSeen: (tourSeenBy) => set({ tourSeenBy }),
    }),
    {
      name: 'quo-settings',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ haptics: s.haptics, language: s.language, themeMode: s.themeMode, remindersEnabled: s.remindersEnabled, remindersAsked: s.remindersAsked, tourSeenBy: s.tourSeenBy, homes: s.homes, shareWithFriends: s.shareWithFriends, shareWithGroups: s.shareWithGroups }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          applyLanguage(state.language);
          applyThemeMode(state.themeMode);
        }
      },
    },
  ),
);

export function applyLanguage(language: LanguageSetting) {
  changeLanguage(language === 'system' ? getDeviceLanguage() : language);
}

// Tells React Native which scheme to use; `useColorScheme()` (and with it every
// themed component) follows. `null` hands control back to the phone.
export function applyThemeMode(mode: ThemeMode) {
  // Missing in the browser. Without the check, loading the saved settings fails there.
  if (typeof Appearance.setColorScheme !== 'function') return;
  Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
}
