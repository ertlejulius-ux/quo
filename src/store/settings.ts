import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { changeLanguage, getDeviceLanguage, type LanguageCode } from '@/i18n';

export type LanguageSetting = 'system' | LanguageCode;

type SettingsState = {
  language: LanguageSetting;
  remindersEnabled: boolean;
  setLanguage: (language: LanguageSetting) => void;
  setRemindersEnabled: (enabled: boolean) => void;
};

// Small settings saved on the phone (survive app restarts).
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      language: 'system',
      remindersEnabled: true,
      setLanguage: (language) => {
        set({ language });
        applyLanguage(language);
      },
      setRemindersEnabled: (remindersEnabled) => set({ remindersEnabled }),
    }),
    {
      name: 'quo-settings',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ language: s.language, remindersEnabled: s.remindersEnabled }),
      onRehydrateStorage: () => (state) => {
        if (state) applyLanguage(state.language);
      },
    },
  ),
);

export function applyLanguage(language: LanguageSetting) {
  changeLanguage(language === 'system' ? getDeviceLanguage() : language);
}
