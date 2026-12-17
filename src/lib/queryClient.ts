import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';

// React Query keeps server data (quest, feed, profile) in a cache and
// reloads it when needed.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

// Reload data when the app comes back to the foreground.
AppState.addEventListener('change', (status) => {
  focusManager.setFocused(status === 'active');
});

// All cache keys in one place, so invalidation is easy.
export const queryKeys = {
  myProfile: ['myProfile'] as const,
  today: (lang: string) => ['today', lang] as const,
  progress: ['progress'] as const,
  friends: ['friends'] as const,
  blocked: ['blocked'] as const,
  search: (q: string) => ['search', q] as const,
  feed: (lang: string) => ['feed', lang] as const,
  comments: (completionId: string) => ['comments', completionId] as const,
  duels: ['duels'] as const,
  map: ['map'] as const,
  signedUrl: (bucket: string, path: string) => ['signedUrl', bucket, path] as const,
};
