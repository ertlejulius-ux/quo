import { useQuery } from '@tanstack/react-query';

import { useLanguage, useMyProfile } from '@/hooks/queries';
import { supabase } from '@/lib/supabase';
import { useFlag } from '@/store/remote';
import { useUserId } from '@/store/session';

import type { Quest } from './types';

export type Outing = {
  kind: 'weekend' | 'campus' | 'city_events';
  place: string;
  partner: string | null;
  url: string | null;
  start: string | null;
  end: string | null;
  open: boolean;
  done: boolean;
  quest: Quest;
};

export type Participation = {
  id: string;
  proof: string;
  host: boolean;
  name: string;
  code: string | null;
  expires: string;
  day: string;
  title: string;
  xp: number;
};

type Memory = {
  id: string;
  day: string;
  title: string;
  xp: number;
  back: string | null;
  front: string | null;
};

async function readList<T>(name: string, args: Record<string, string>): Promise<T[]> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data ?? [];
}

export function useOutings(day?: string, enabled = true) {
  const lang = useLanguage();
  const profile = useMyProfile().data;
  const campus = useFlag('campus');
  const weekend = useFlag('weekend');
  const events = useFlag('city_events');
  const active = enabled && !!profile && !!day && (campus || weekend || events);
  const query = useQuery({
    queryKey: ['outings', profile?.id, profile?.city_id, day, lang, campus, weekend, events],
    queryFn: () => readList<Outing>('get_outings', { p_lang: lang }),
    enabled: active,
    refetchInterval: 300_000,
  });
  const flags = { campus, weekend, city_events: events };
  return { ...query, items: active ? (query.data ?? []).filter((item) => flags[item.kind]) : [] };
}

export function useParticipations() {
  const uid = useUserId();
  const lang = useLanguage();
  const enabled = useFlag('together');
  return useQuery({
    queryKey: ['together', uid, lang],
    queryFn: () => readList<Participation>('my_participations', { p_lang: lang }),
    enabled: enabled && !!uid,
    refetchInterval: (query) => {
      const first = query.state.data?.[0];
      return first ? Math.max(1000, Date.parse(first.expires) - Date.now()) : false;
    },
    staleTime: 0,
    gcTime: 0,
  });
}

export async function answerParticipation(id: string, code: string | null, lang: string) {
  const { data, error } = await supabase.rpc('answer_participation', {
    p_id: id, p_accept: code !== null, p_code: code, p_lang: lang,
  });
  if (error) throw error;
  return data as number;
}

export function useMemories(month: string) {
  const uid = useUserId();
  const lang = useLanguage();
  return useQuery({
    queryKey: ['memories', uid, month, lang],
    queryFn: () => readList<Memory>('get_memories', { p_month: month, p_lang: lang }),
    enabled: !!uid,
    gcTime: 0,
  });
}
