import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import type { CityId, QuestTier } from '@/api/types';
import { queryKeys } from '@/lib/queryClient';
import { refreshRemote } from '@/store/remote';

import type { SelectOption } from './form';

export function useAdminQuery<T>(key: string[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: queryKeys.admin(...key), queryFn: fn, enabled, staleTime: 0 });
}

// After a change: reload admin lists, and the app's own remote settings,
// so the admin sees the effect right away.
export function useAdminRefresh() {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin'] });
    await refreshRemote(true);
    queryClient.invalidateQueries({ queryKey: ['outings'] });
    queryClient.invalidateQueries({ queryKey: ['today'] });
    queryClient.invalidateQueries({ queryKey: ['challenges'] });
    queryClient.invalidateQueries({ queryKey: ['achievements'] });
  };
}

export const CITIES: CityId[] = ['vienna', 'graz'];
export const TIERS: QuestTier[] = ['easy', 'explore', 'social_light', 'brave', 'boss'];

export function useOptions() {
  const { t } = useTranslation();
  const cityOptions: SelectOption[] = CITIES.map((c) => ({ value: c, label: t(`cities.${c}`) }));
  const tierOptions: SelectOption[] = TIERS.map((x) => ({ value: x, label: t(`tiers.${x}`) }));
  return { cityOptions, tierOptions };
}
