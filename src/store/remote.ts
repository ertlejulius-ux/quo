import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { fetchBootstrap } from '@/api/remote';
import type { Announcement, Bootstrap } from '@/api/types';
import { links as defaultLinks } from '@/config/links';
import i18n, { applyTextOverrides } from '@/i18n';
import { appVersion, platform } from '@/lib/appInfo';
import { checkForOtaUpdate, type OtaStrategy } from '@/lib/updates';

// Remote control of the app. The admin area changes these values on the
// server; the app loads them at start and whenever it comes back to the
// foreground. The last known values are saved, so the app also works offline.

// Features that exist as switches. If the server does not know a switch,
// these defaults are used.
export const DEFAULT_FLAGS = {
  phone_login: false,
  invites: true,
  share_cards: true,
  coop_tags: true,
  together: false,
  campus: false,
  weekend: false,
  city_events: false,
  memories: false,
  nudges: true,
  leaderboard: true,
  achievements: false,
  quest_reroll: true,
  community_challenges: false,
  friend_suggestions: true,
  push_notifications: true,
  notifications_inbox: true,
  // Outside the core loop. Off until the first test shows the core works.
  duels: false,
  own_events: false,
  stories: false,
  selfie_replies: false,
  emoji_reactions: false,
  // Need the database update. It switches them on.
  event_invites: false,
  out_now: false,
  quest_together: false,
  quest_ideas: false,
  daily_puzzle: false,
  xp_shop: false,
  dach_cities: false,
} as const;

export type FlagKey = keyof typeof DEFAULT_FLAGS;

type RemoteState = {
  bootstrap: Bootstrap | null;
  loadedAt: number | null;
  dismissed: string[]; // announcement ids the user closed
  dismiss: (id: string) => void;
};

export const useRemoteStore = create<RemoteState>()(
  persist(
    (set) => ({
      bootstrap: null,
      loadedAt: null,
      dismissed: [],
      dismiss: (id) => set((s) => ({ dismissed: [...s.dismissed.slice(-50), id] })),
    }),
    {
      name: 'quo-remote',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ bootstrap: s.bootstrap, dismissed: s.dismissed }),
      onRehydrateStorage: () => (state) => {
        if (state?.bootstrap) applyTextOverrides(i18n.language, state.bootstrap.translations);
      },
    },
  ),
);

const MIN_INTERVAL_MS = 60_000;
let inFlight: Promise<void> | null = null;

// Loads the latest settings. `force` skips the one-minute pause.
export function refreshRemote(force = false): Promise<void> {
  const { loadedAt } = useRemoteStore.getState();
  if (!force && loadedAt && Date.now() - loadedAt < MIN_INTERVAL_MS) return Promise.resolve();
  if (inFlight) return inFlight;
  const lang = i18n.language;
  inFlight = fetchBootstrap({ platform, appVersion, lang })
    .then((bootstrap) => {
      useRemoteStore.setState({ bootstrap, loadedAt: Date.now() });
      applyTextOverrides(lang, bootstrap.translations);
      const strategy = bootstrap.config['app.ota_strategy'];
      checkForOtaUpdate(isOtaStrategy(strategy) ? strategy : 'next_launch');
    })
    .catch(() => {
      // Offline: keep the last saved values.
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

function isOtaStrategy(value: unknown): value is OtaStrategy {
  return value === 'next_launch' || value === 'immediate' || value === 'off';
}

// Reload when the language changes (banners and texts are per language).
i18n.on('languageChanged', () => {
  refreshRemote(true);
});

// ---------- Hooks for screens ----------

export function useFlag(key: FlagKey): boolean {
  return useRemoteStore((s) => s.bootstrap?.flags?.[key] ?? DEFAULT_FLAGS[key]);
}

export function getFlag(key: FlagKey): boolean {
  return useRemoteStore.getState().bootstrap?.flags?.[key] ?? DEFAULT_FLAGS[key];
}

export function useConfig<T>(key: string, fallback: T): T {
  return useRemoteStore((s) => {
    const value = s.bootstrap?.config?.[key];
    return value === undefined || value === null ? fallback : (value as T);
  });
}

export function getConfig<T>(key: string, fallback: T): T {
  const value = useRemoteStore.getState().bootstrap?.config?.[key];
  return value === undefined || value === null ? fallback : (value as T);
}

export type AppLinks = typeof defaultLinks & { website?: string };

export function useLinks(): AppLinks {
  const remote = useConfig<Partial<AppLinks>>('links', {});
  return { ...defaultLinks, ...remote };
}

const EMPTY: Announcement[] = [];

function notExpired(a: Announcement): boolean {
  return !a.ends_at || new Date(a.ends_at).getTime() > Date.now();
}

export function useAnnouncements(): Announcement[] {
  const announcements = useRemoteStore((s) => s.bootstrap?.announcements ?? EMPTY);
  const dismissed = useRemoteStore((s) => s.dismissed);
  return announcements.filter((a) => !dismissed.includes(a.id) && notExpired(a));
}

export function useStaffRole() {
  return useRemoteStore((s) => s.bootstrap?.staff_role ?? null);
}
