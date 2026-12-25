import { useQuery } from '@tanstack/react-query';

import { fetchEventInvites } from '@/api/together';
import { useFlag } from '@/store/remote';
import { useUserId } from '@/store/session';

export function useEventInvites() {
  const userId = useUserId();
  const enabled = useFlag('event_invites');
  const query = useQuery({ queryKey: ['eventInvites', userId], enabled: !!userId && enabled, staleTime: 60_000, queryFn: fetchEventInvites });
  return { enabled, invites: query.data ?? [], reload: query.refetch };
}
