import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { nextMidnight } from '@/lib/lock/plan';
import { changeLanguage, getDeviceLanguage, type LanguageCode } from '@/i18n';

export type LanguageSetting = 'system' | LanguageCode;
export type ThemeMode = 'system' | 'light' | 'dark';

export type HapticMode = 'strong' | 'soft' | 'off';

export type HomePosition = { latitude: number; longitude: number };
export const homeDistances = [100, 200, 300] as const;
export type HomeMeters = (typeof homeDistances)[number];

export const guideDone = 99;

// `interests`: how often someone was asked without choosing any. Twice is enough.
export type Asked = { hours?: boolean; interests?: number };

type SettingsState = {
  haptics: HapticMode;
  setHaptics: (haptics: HapticMode) => void;
  language: LanguageSetting;
  themeMode: ThemeMode;
  remindersEnabled: boolean;
  reminderHour: number;
  stamps: number; // finished quests on this phone: the stamp gets shorter after the first few
  remindersAsked: boolean; // offered once, after the first quest
  guide: Record<string, number>; // by account: the step of the explanation someone is at
  ownQuest: Record<string, { day: string; title: string }>; // by account: made up for this day, not done yet
  hiddenPeople: Record<string, string[]>; // by account: suggestions someone does not want to see again
  asked: Record<string, Asked>; // by account: questions that came up later
  homes: Record<string, HomePosition>; // by account. Never leaves the phone.
  oldHomes: Record<string, HomePosition & { until: number }>; // also counts until midnight after moving
  homeMeters: HomeMeters; // how far away a quest outside has to be
  shareWithFriends: boolean; // the last choice in the photo review
  shareWithGroups: string[]; // private groups only, city groups are chosen every time
  setHome: (userId: string, home: HomePosition | null) => void;
  setHomeMeters: (meters: HomeMeters) => void;
  setAudience: (friends: boolean, groups: string[]) => void;
  setLanguage: (language: LanguageSetting) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setRemindersEnabled: (enabled: boolean) => void;
  setRemindersAsked: () => void;
  setGuide: (userId: string, step: number) => void;
  setReminderHour: (hour: number) => void;
  setAsked: (userId: string, next: Asked) => void;
  setOwnQuest: (userId: string, own: { day: string; title: string } | null) => void;
  hidePerson: (userId: string, person: string) => void;
  forgetUser: (userId: string) => void;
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
      reminderHour: 10,
      stamps: 0,
      remindersAsked: false,
      guide: {},
      asked: {},
      ownQuest: {},
      hiddenPeople: {},
      homes: {},
      oldHomes: {},
      homeMeters: 300,
      shareWithFriends: true,
      shareWithGroups: [],
      // Moving home does not open anything today: the old place counts as well until midnight.
      setHome: (userId, home) => set(({ homes, oldHomes }) => {
        const { [userId]: old, ...others } = homes;
        const before = oldHomes[userId];
        const now = Date.now();
        const keep = before && before.until > now ? before : old ? { ...old, until: nextMidnight(now) } : undefined;
        const { [userId]: _before, ...rest } = oldHomes;
        return { homes: home ? { ...others, [userId]: home } : others, oldHomes: keep ? { ...rest, [userId]: keep } : rest };
      }),
      setHomeMeters: (homeMeters) => set({ homeMeters }),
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
      setGuide: (userId, step) => set(({ guide }) => ({ guide: { ...guide, [userId]: step } })),
      setReminderHour: (reminderHour) => set({ reminderHour }),
      setAsked: (userId, next) => set(({ asked }) => ({ asked: { ...asked, [userId]: { ...asked[userId], ...next } } })),
      setOwnQuest: (userId, own) => set(({ ownQuest: { [userId]: _old, ...others } }) => ({ ownQuest: own ? { ...others, [userId]: own } : others })),
      hidePerson: (userId, person) => set(({ hiddenPeople }) => ({ hiddenPeople: { ...hiddenPeople, [userId]: [...(hiddenPeople[userId] ?? []), person] } })),
      // The account is gone: so is everything this phone knew about it.
      forgetUser: (userId) => set(({ homes: { [userId]: _h, ...homes }, oldHomes: { [userId]: _o, ...oldHomes }, guide: { [userId]: _g, ...guide }, asked: { [userId]: _a, ...asked }, ownQuest: { [userId]: _q, ...ownQuest }, hiddenPeople: { [userId]: _p, ...hiddenPeople } }) => (
        { homes, oldHomes, guide, asked, ownQuest, hiddenPeople, shareWithFriends: true, shareWithGroups: [] })),
    }),
    {
      name: 'quo-settings',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ haptics: s.haptics, language: s.language, themeMode: s.themeMode, remindersEnabled: s.remindersEnabled, remindersAsked: s.remindersAsked, guide: s.guide, asked: s.asked, ownQuest: s.ownQuest, hiddenPeople: s.hiddenPeople, reminderHour: s.reminderHour, stamps: s.stamps, homes: s.homes, oldHomes: s.oldHomes, homeMeters: s.homeMeters, shareWithFriends: s.shareWithFriends, shareWithGroups: s.shareWithGroups }),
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
