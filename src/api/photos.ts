import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { useLanguage } from '@/hooks/queries';
import { supabase } from '@/lib/supabase';
import { useUserId } from '@/store/session';

// Your own photos stay with you; friends only see a post for a limited time.
// The server decides who may open what.

export type CompletionPhoto = {
  id: string;
  day: string;
  created_at: string;
  is_own: boolean;
  title: string;
  back: string;
  front: string;
};

export type MyPhoto = { id: string; day: string; created_at: string; back: string; front: string };

const PAGE = 30;

// One post. Fails with NOT_FOUND once a friend's post is no longer open.
export function useCompletion(id: string) {
  const lang = useLanguage();
  return useQuery({
    queryKey: ['completion', id, lang],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_completion', { p_id: id, p_lang: lang });
      if (error) throw error;
      return data as CompletionPhoto;
    },
  });
}

// All own photos, newest first.
export function useMyPhotos() {
  const user = useUserId();
  return useInfiniteQuery({
    queryKey: ['myPhotos', user],
    enabled: !!user,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc('get_my_photos', { p_before: pageParam, p_limit: PAGE });
      if (error) throw error;
      return (data ?? []) as MyPhoto[];
    },
    getNextPageParam: (last) => (last.length < PAGE ? undefined : last[last.length - 1].created_at),
  });
}
