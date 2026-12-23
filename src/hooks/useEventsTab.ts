import { useMyProfile } from '@/hooks/queries';
import { hasEvents } from '@/hooks/useCityEvents';
import { useFlag } from '@/store/remote';

// The events tab is there when the city has enough calendars and events are switched on.
export function useEventsTab() {
  const campus = useFlag('campus');
  const cityEvents = useFlag('city_events');
  const city = useMyProfile().data?.city_id;
  return (campus || cityEvents) && hasEvents(city);
}
