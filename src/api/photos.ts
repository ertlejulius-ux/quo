import type { CityId } from '@/api/types';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { useLanguage } from '@/hooks/queries';
import { supabase } from '@/lib/supabase';
import { useUserId } from '@/store/session';

import { deleteFiles } from './storage';

// Your own photos stay with you; friends only see a post for a limited time.
// The server decides who may open what.

export type CompletionPhoto = {
  id: string;
  day: string;
  city?: CityId | null;
  created_at: string;
  is_own: boolean;
  time_hidden?: boolean; // a stranger from a city group only learns the day
  archived?: boolean; // only the owner ever gets one of these
  title: string;
  note?: string | null; // what the person wrote about it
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

// Photos someone put away. Nobody else can open them.
export function useArchive() {
  const user = useUserId();
  return useQuery({
    queryKey: ['archive', user],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_archived_photos');
      if (error) throw error;
      return (data ?? []) as MyPhoto[];
    },
  });
}

export async function archivePhoto(id: string, archived: boolean) {
  const { error } = await supabase.rpc('archive_photo', { p_id: id, p_archived: archived });
  if (error) throw error;
}

// The post is gone with the first call. If removing the files is cut off, the next start of
// the app finishes it (cleanLoosePhotos).
export async function deletePhoto(id: string) {
  const { data, error } = await supabase.rpc('delete_photo', { p_id: id });
  if (error) throw error;
  await deleteFiles('proofs', (data ?? []) as string[]).catch(() => {});
}
