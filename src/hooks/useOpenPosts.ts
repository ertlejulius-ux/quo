import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { feedHours } from '@/api/places';

// Friends see a post for a limited time. The server refuses new requests after that;
// this makes sure a screen that is already open (or offline) lets go of it as well.

export function postClosesAt(createdAt: string) {
  return Date.parse(createdAt) + feedHours() * 60 * 60 * 1000;
}

// The current time, updated when the next post closes and when the app comes back.
function useClock(closing: number[]) {
  const [now, setNow] = useState(() => Date.now());
  const next = closing.reduce((min, at) => (at > now && at < min ? at : min), Infinity);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(Date.now());
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (next === Infinity) return;
    // Timers cannot run longer than about 24 days; checking once a day is plenty.
    const wait = Math.min(Math.max(next - Date.now(), 0) + 50, 24 * 60 * 60 * 1000);
    const timer = setTimeout(() => setNow(Date.now()), wait);
    return () => clearTimeout(timer);
  }, [next, now]);
  return now;
}

// Only the posts that are still open.
export function useOpenPosts<T extends { created_at: string }>(posts: T[]): T[] {
  const now = useClock(posts.map((p) => postClosesAt(p.created_at)));
  return useMemo(() => posts.filter((p) => postClosesAt(p.created_at) > now), [posts, now]);
}
