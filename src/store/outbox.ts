import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { type Choices, completeChoice, completeEvent, completeOwn, fetchLoosePhotos, type Proof, type VisitResult } from '@/api/choices';
import { deleteFiles, uploadJpeg } from '@/api/storage';
import { dropFiles, fileUri, hasFile, keepFile } from '@/lib/draftFiles';
import { type ErrorCode, getErrorCode } from '@/lib/errors';
import { queryClient } from '@/lib/queryClient';
import { KEEP_DAYS, OWN_QUEST, type Visit, waitAfter } from '@/lib/visit';

import { useSessionStore } from './session';

type SendProof = Omit<Proof, 'photoBackPath' | 'photoFrontPath' | 'doneAt' | 'clientId'>;

// A finished quest whose photos are not on the server yet.
export type Waiting = Visit & {
  userId: string;
  accuracy: number | null;
  tagged: string[];
  proof: SendProof;
  files: { back: string; front: string }; // on this phone
  uploaded: { back?: string; front?: string }; // already on the server: a retry does not send them twice
  tries: number;
  nextAt: number;
  sent: boolean; // arrived, only the new state of the day is still missing
  failed: ErrorCode | null; // the server said no for good
};

type Outbox = { waiting: Waiting[]; results: Record<string, VisitResult> };

export const useOutbox = create<Outbox>()(
  persist((): Outbox => ({ waiting: [], results: {} }), {
    name: 'quo-outbox',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: (s) => ({ waiting: s.waiting }),
  }),
);

const get = useOutbox.getState;
const change = (id: string, next: Partial<Waiting>) =>
  useOutbox.setState((s) => ({ waiting: s.waiting.map((w) => (w.id === id ? { ...w, ...next } : w)) }));

function remove(entry: Waiting) {
  dropFiles([entry.files.back, entry.files.front]);
  useOutbox.setState((s) => ({ waiting: s.waiting.filter((w) => w.id !== entry.id) }));
}

const loaded = new Promise<void>((resolve) => {
  if (useOutbox.persist.hasHydrated()) resolve();
  else useOutbox.persist.onFinishHydration(() => resolve());
});

// ---------- What the app calls ----------

type NewVisit = Omit<Visit, 'id' | 'at'> & { accuracy: number | null; tagged: string[]; proof: SendProof; back: string; front: string };

// Keeps the photos on the phone and starts sending. From here on the quest counts.
export async function finishVisit(userId: string, { back, front, ...visit }: NewVisit): Promise<Waiting> {
  await loaded;
  const id = Crypto.randomUUID();
  const files = { back: await keepFile(back, `${id}-back.jpg`), front: await keepFile(front, `${id}-front.jpg`) };
  const entry: Waiting = { ...visit, id, at: new Date().toISOString(), userId, files, uploaded: {}, tries: 0, nextAt: 0, sent: false, failed: null };
  useOutbox.setState((s) => ({ waiting: [...s.waiting, entry] }));
  void sendWaiting();
  return entry;
}

export const capWaiting = (minutes: number) =>
  useOutbox.setState((s) => ({ waiting: s.waiting.map((w) => (w.minutes > minutes ? { ...w, minutes } : w)) }));

export function retryVisit(id: string) {
  change(id, { failed: null, tries: 0, nextAt: 0 });
  void sendWaiting();
}

export function dropVisit(id: string) {
  const entry = get().waiting.find((w) => w.id === id);
  if (!entry) return;
  forgetUploads(entry);
  remove(entry);
}

export async function forgetVisitsOf(userId: string) {
  await loaded;
  get().waiting.filter((w) => w.userId === userId).forEach(remove);
}

let running: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

// Sends everything that is due, one after the other. Safe to call at any time.
export function sendWaiting(now = false): Promise<void> {
  running ??= loaded.then(() => run(now)).catch(() => {}).finally(() => { running = null; plan(); });
  return running;
}

function plan() {
  clearTimeout(timer);
  const userId = useSessionStore.getState().session?.user.id;
  const next = Math.min(...get().waiting.filter((w) => w.userId === userId && !w.failed).map((w) => w.nextAt));
  if (Number.isFinite(next)) timer = setTimeout(() => void sendWaiting(), Math.max(500, next - Date.now()));
}

async function run(now: boolean) {
  const tooOld = Date.now() - (KEEP_DAYS + 1) * 24 * 3600_000;
  get().waiting.filter((w) => Date.parse(w.at) < tooOld).forEach(remove);
  const userId = useSessionStore.getState().session?.user.id;
  for (const { id } of get().waiting.filter((w) => w.userId === userId)) {
    const entry = get().waiting.find((w) => w.id === id);
    if (entry && !entry.failed && (now || entry.nextAt <= Date.now())) await send(entry);
  }
}

// ---------- One visit ----------

function forgetUploads(entry: Waiting) {
  const paths = [entry.uploaded.back, entry.uploaded.front].filter((p): p is string => !!p);
  if (paths.length) deleteFiles('proofs', paths).catch(() => {});
}

const wait = (entry: Waiting, next: Partial<Waiting> = {}) =>
  change(entry.id, { ...next, tries: entry.tries + 1, nextAt: Date.now() + waitAfter(entry.tries + 1) });

async function send(entry: Waiting) {
  if (entry.sent) return settle(entry);
  const uploaded = { ...entry.uploaded };
  try {
    for (const side of ['back', 'front'] as const) {
      if (uploaded[side]) continue;
      // A photo that is gone from the phone will not come back by trying again.
      if (!hasFile(entry.files[side])) return change(entry.id, { failed: 'PHOTO_NOT_UPLOADED' });
      uploaded[side] = await uploadJpeg('proofs', entry.userId, fileUri(entry.files[side]));
      change(entry.id, { uploaded: { ...uploaded } });
    }
    const proof: Proof = {
      ...entry.proof, photoBackPath: uploaded.back!, photoFrontPath: uploaded.front!, doneAt: entry.at, clientId: entry.id,
    };
    const result = entry.event
      ? await completeEvent({ title: entry.title, ...entry.event }, proof)
      : entry.questId === OWN_QUEST ? await completeOwn(entry.title, entry.accuracy, entry.tagged, proof)
      : await completeChoice(entry.questId!, entry.accuracy, entry.tagged, proof);
    useOutbox.setState((s) => ({ results: { ...s.results, [entry.id]: result } }));
    change(entry.id, { sent: true });
    await settle({ ...entry, sent: true });
  } catch (e) {
    const code = getErrorCode(e);
    const now = { ...entry, uploaded };
    if (code === null || code === 'NETWORK') return wait(entry);
    // Done on another phone: nothing is missing.
    if (code === 'ALREADY_COMPLETED') {
      forgetUploads(now);
      return settle(entry);
    }
    // A friend or a group is gone by now. The photos still count without them.
    if ((code === 'NOT_FRIENDS' || code === 'TOO_MANY_TAGS') && entry.tagged.length) return wait(entry, { tagged: [] });
    if (code === 'GROUP_NOT_FOUND' && entry.proof.audience.groups.length) {
      return wait(entry, { proof: { ...entry.proof, audience: { ...entry.proof.audience, groups: [] } } });
    }
    if ((code === 'PHOTO_NOT_UPLOADED' || code === 'INVALID_PHOTO_PATH') && entry.tries < 5) return wait(entry, { uploaded: {} });
    change(entry.id, { failed: code });
  }
}

// The day has to know the quest before the phone forgets it, or the apps would close for a moment.
async function settle(entry: Waiting) {
  const before = Date.now();
  await queryClient.refetchQueries({ queryKey: ['choices'] });
  const fresh = queryClient.getQueryCache().findAll({ queryKey: ['choices'] }).some((q) =>
    q.state.dataUpdatedAt >= before && q.state.data && !(q.state.data as Choices).offline);
  if (!fresh) return wait(entry, { sent: true });
  remove(entry);
  for (const key of ['feed', 'photoMap', 'myPhotos', 'weekReview', 'groups', 'progress', 'profile', 'friends', 'invite', 'notifications']) {
    void queryClient.invalidateQueries({ queryKey: [key] });
  }
}

// ---------- Leftovers ----------

let cleaned = false;
export async function cleanLoosePhotos() {
  if (cleaned) return;
  cleaned = true;
  await deleteFiles('proofs', await fetchLoosePhotos());
}
