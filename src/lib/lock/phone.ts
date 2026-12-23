import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type * as DeviceActivity from 'react-native-device-activity';

import i18n from '@/i18n';
import { darkColors } from '@/theme/colors';

import { earliest, type Fired, type Session, steps, watchEnd } from './plan';

// Everything the lock asks of the iPhone (Apple's Screen Time API). Which apps were chosen
// stays with iOS: the app only gets sealed tokens and how many there are.

// Needs the real app on an iPhone. In Expo Go, on Android and on the web there is no lock.
export const lockSupported =
  Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 16 && !!requireOptionalNativeModule('ReactNativeDeviceActivity');

// Loaded only where it exists. Everywhere else the package would complain.
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const screenTime = () => require('react-native-device-activity') as typeof DeviceActivity;

const CHOSEN = 'obliko'; // the locked apps
export const DRAFT = 'draft'; // what is ticked in the open list, not saved yet
const TOKENS = 'familyActivitySelectionIds';

export type AppCount = { apps: number; groups: number; sites: number };
export const total = (c: AppCount) => c.apps + c.groups + c.sites;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- Permission ----------

// Right after the start iOS answers "not asked yet" for a moment, even when it was allowed.
export async function isAllowed() {
  for (let i = 0; i < 6; i++) {
    const status = screenTime().getAuthorizationStatus();
    if (status !== 0) return status === 2;
    await wait(250);
  }
  return false;
}

export async function askPermission() {
  try {
    await screenTime().requestAuthorization('individual');
  } catch {
    return false; // said no, or Screen Time is managed by someone else
  }
  return isAllowed();
}

// ---------- The chosen apps ----------

function count(id: string): AppCount {
  const m = screenTime().activitySelectionMetadata({ activitySelectionId: id }) as
    { applicationCount?: number; categoryCount?: number; webDomainCount?: number; webdomainCount?: number } | undefined;
  return { apps: m?.applicationCount ?? 0, groups: m?.categoryCount ?? 0, sites: m?.webDomainCount ?? m?.webdomainCount ?? 0 };
}

export const chosenCount = () => count(CHOSEN);

const tokens = () => ({ ...(screenTime().userDefaultsGet<Record<string, string>>(TOKENS) ?? {}) });

export function startDraft() {
  const { [DRAFT]: _old, ...rest } = tokens();
  screenTime().userDefaultsSet(TOKENS, rest[CHOSEN] ? { ...rest, [DRAFT]: rest[CHOSEN] } : rest);
}

// The list saves with a short delay after a tap.
export async function readDraft() {
  await wait(600); // also lets the list slide away, so the next sheet can open
  const draft = count(DRAFT);
  const before = chosenCount();
  const removed = total(before) > 0
    && !screenTime().isSubsetOf({ activitySelectionId: CHOSEN }, { activitySelectionId: DRAFT });
  return { count: draft, removed };
}

export function dropDraft() {
  const { [DRAFT]: _old, ...rest } = tokens();
  screenTime().userDefaultsSet(TOKENS, rest);
}

export function keepDraft() {
  const { [DRAFT]: draft, ...rest } = tokens();
  if (draft) screenTime().userDefaultsSet(TOKENS, { ...rest, [CHOSEN]: draft });
  return chosenCount();
}

// ---------- Open and closed ----------

export function openApps() {
  if (screenTime().isShieldActive()) screenTime().resetBlocks('app');
}

export function closeApps(fresh: boolean) {
  const st = screenTime();
  if (fresh) st.resetBlocks('app'); // other apps than before
  if (fresh || !st.isShieldActive()) st.blockSelection({ activitySelectionId: CHOSEN }, 'app');
}

// ---------- Watching the time ----------

const parts = (ms: number) => {
  const d = new Date(ms);
  return {
    year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(),
    hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds(),
  };
};
const MINUTE = 60_000;
const close = (notBefore: number) => ({ type: 'blockSelection' as const, familyActivitySelectionId: CHOSEN, neverTriggerBefore: new Date(notBefore) });

// The actions run in the extension, also when the app is closed.
export async function watch(session: Session) {
  const st = screenTime();
  const apps = st.getFamilyActivitySelectionId(CHOSEN);
  if (!apps) throw new Error('No apps chosen');
  const { name, from, minutes } = session;
  const end = watchEnd(from, session.end);
  st.configureActions({ activityName: name, callbackName: 'intervalDidEnd', actions: [close(session.end - MINUTE)] });
  if (from > Date.now()) {
    st.configureActions({
      activityName: name, callbackName: 'intervalDidStart',
      actions: [{ type: 'resetBlocks', neverTriggerBefore: new Date(from - MINUTE) }],
    });
  }
  if (!session.byClock) {
    st.configureActions({
      activityName: name, callbackName: 'eventDidReachThreshold', eventName: `m${minutes}`,
      actions: [close(earliest(session, minutes))],
    });
  }
  await st.startMonitoring(
    name,
    { intervalStart: parts(from), intervalEnd: parts(end), repeats: false },
    steps(session).map((m) => ({
      eventName: `m${m}`, familyActivitySelection: apps, threshold: { hour: Math.floor(m / 60), minute: m % 60 },
    })),
  );
}

export async function watchPause(name: string, until: number) {
  const st = screenTime();
  st.configureActions({ activityName: name, callbackName: 'intervalDidEnd', actions: [close(until - MINUTE)] });
  const now = Date.now();
  await st.startMonitoring(name, { intervalStart: parts(now), intervalEnd: parts(watchEnd(now, until)), repeats: false }, []);
}

// Actions first: stopping also counts as an end for iOS and would run them.
export function unwatch(name: string) {
  screenTime().cleanUpAfterActivity(name);
  screenTime().stopMonitoring([name]);
}

export function fired(): Fired[] {
  return screenTime().getEvents()
    .filter((e) => e.callbackName === 'eventDidReachThreshold')
    .map((e) => ({
      activity: e.activityName,
      minutes: Number(String((e as { eventName?: string }).eventName ?? '').slice(1)) || 0,
      at: e.lastCalledAt.getTime(),
    }))
    .filter((e) => e.minutes > 0);
}

export function release() {
  const st = screenTime();
  const names = new Set([...st.getActivities(), ...st.getEvents().map((e) => e.activityName)]);
  names.forEach((name) => st.cleanUpAfterActivity(name));
  st.stopMonitoring();
  st.resetBlocks('app');
}

// ---------- What someone sees on a locked app ----------

const rgb = (hex: string) => ({
  red: parseInt(hex.slice(1, 3), 16), green: parseInt(hex.slice(3, 5), 16), blue: parseInt(hex.slice(5, 7), 16), alpha: 1,
});

export function writeShield(canNotify: boolean) {
  const st = screenTime();
  const config = {
    title: i18n.t('lock.shieldTitle'),
    subtitle: i18n.t('lock.shieldText'),
    primaryButtonLabel: i18n.t('lock.shieldClose'),
    iconSystemName: 'lock.fill',
    iconTint: rgb(darkColors.onDeep),
    backgroundColor: rgb(darkColors.accentDeep),
    titleColor: rgb(darkColors.onDeep),
    subtitleColor: rgb(darkColors.onDeepMuted),
    primaryButtonLabelColor: rgb(darkColors.accentDeep),
    primaryButtonBackgroundColor: rgb(darkColors.onDeep),
    // iOS does not let a locked app open another one. A notification to tap is the way there.
    ...(canNotify ? { secondaryButtonLabel: i18n.t('lock.shieldQuests'), secondaryButtonLabelColor: rgb(darkColors.onDeep) } : {}),
  };
  const actions = {
    primary: { behavior: 'close' as const },
    ...(canNotify ? {
      secondary: {
        behavior: 'close' as const,
        actions: [{ type: 'sendNotification' as const, payload: { title: i18n.t('lock.noticeTitle'), body: i18n.t('lock.noticeText') } }],
      },
    } : {}),
  };
  st.updateShieldWithId(config, actions); // the extension takes this one when it locks
  st.updateShield(config, actions);
  st.userDefaultsSet(`shieldConfigurationForSelection_${CHOSEN}`, config);
  st.userDefaultsSet(`shieldActionsForSelection_${CHOSEN}`, actions);
}
