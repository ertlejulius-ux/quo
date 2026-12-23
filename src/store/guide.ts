import type { ViewInstance } from 'react-native';

// The things on the screen the guide can point at. Each one says where it is when asked.
export type GuideId = 'quest' | 'others' | 'start' | 'week' | 'friends' | 'map' | 'events' | 'profile' | 'setup';
export type Box = { x: number; y: number; width: number; height: number };

const places = new Map<GuideId, Map<string, () => Promise<Box | null>>>();

function put(id: GuideId, part: string, find: (() => Promise<Box | null>) | null) {
  const parts = places.get(id) ?? new Map<string, () => Promise<Box | null>>();
  if (find) parts.set(part, find);
  else parts.delete(part);
  places.set(id, parts);
}

// Several parts with the same id count as one thing (the closed quest cards).
export const guideRef = (id: GuideId, part = '') => (view: ViewInstance | null) => {
  put(id, part, view && (() => new Promise((resolve) => {
    view.measureInWindow((x, y, width, height) => resolve(width > 0 && height > 0 ? { x, y, width, height } : null));
  })));
};

// For things that cannot be measured (Apple's own tab bar).
export const setGuideBox = (id: GuideId, box: Box) => put(id, '', () => Promise.resolve(box));

export async function whereIs(id: GuideId): Promise<Box | null> {
  const found = await Promise.all([...(places.get(id)?.values() ?? [])].map((find) => find()));
  const boxes = found.filter((b): b is Box => !!b);
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, width: Math.max(...boxes.map((b) => b.x + b.width)) - x, height: Math.max(...boxes.map((b) => b.y + b.height)) - y };
}

// The page with the quests scrolls on small phones. It says how to bring a part of it into view.
let bringIntoView: ((box: Box) => void) | null = null;
export const setGuideScroll = (scroll: ((box: Box) => void) | null) => { bringIntoView = scroll; };
const inPage: GuideId[] = ['quest', 'others', 'start', 'setup'];
export const showOnPage = (id: GuideId, box: Box) => { if (inPage.includes(id)) bringIntoView?.(box); };
