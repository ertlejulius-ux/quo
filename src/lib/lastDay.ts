import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Choices } from '@/api/choices';

import { viennaDay } from './visit';

// Today's quests as they were the last time there was internet.
const KEY = 'quo-day';

export async function rememberDay(user: string | null, lang: string, data: Choices) {
  await AsyncStorage.setItem(KEY, JSON.stringify({ user, lang, data })).catch(() => {});
}

export async function lastDay(user: string | null, lang: string): Promise<Choices | null> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as { user: string; lang: string; data: Choices } | null;
    if (!saved || saved.user !== user || saved.lang !== lang || saved.data.date !== viennaDay(Date.now())) return null;
    return { ...saved.data, time: saved.data.time.filter((c) => Date.parse(c.ends_at) > Date.now()), offline: true };
  } catch {
    return null;
  }
}

// The profile and the groups as they were last, so the app also starts without internet.
const saved = (name: 'profile' | 'groups') => `quo-last-${name}`;

export async function keep(name: 'profile' | 'groups', user: string, value: unknown) {
  await AsyncStorage.setItem(saved(name), JSON.stringify({ user, value })).catch(() => {});
}

export async function kept<T>(name: 'profile' | 'groups', user: string): Promise<T | null> {
  try {
    const found = JSON.parse((await AsyncStorage.getItem(saved(name))) ?? 'null') as { user: string; value: T } | null;
    return found?.user === user ? found.value : null;
  } catch {
    return null;
  }
}

export const forgetDay = () => AsyncStorage.multiRemove([KEY, saved('profile'), saved('groups')]).catch(() => {});
