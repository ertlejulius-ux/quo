import { useFlag } from '@/store/remote';

// The events tab is there as soon as one of its sources is switched on.
export function useEventsTab() {
  const campus = useFlag('campus');
  const cityEvents = useFlag('city_events');
  const weekend = useFlag('weekend');
  return campus || cityEvents || weekend;
}
