import { supabase } from '@/lib/supabase';

import type { CityId, Quest } from './types';

// The day in one answer: the quests to choose from, the week, the time someone has
// earned and their own rules. The server decides all of it, the app only shows it.

export const interests = ['music', 'food', 'art', 'sport', 'nature', 'party', 'free', 'creative'] as const;
export type Interest = (typeof interests)[number];
export type CardKind = 'home' | 'friends' | 'city' | 'own' | 'brave' | 'mine' | 'together'; // mine: made up by the person
export type Openness = 1 | 2 | 3;

export type ChoiceQuest = Quest & { indoor: boolean; needs_company: boolean; interests: Interest[]; question?: string };
export type ChoiceCard = { kind: CardKind; done: boolean; quest: ChoiceQuest; with?: string }; // with: done as a pair
export type QuestInvite = { id: string; name: string; title: string };

export type Rules = {
  minutes: number; // how long one quest unlocks, 0 to 120
  minutes_next?: number | null; // more minutes, from tomorrow
  weekly_goal: number; // 2 to 7
  interests: Interest[];
  openness: Openness;
  lock_wanted: boolean | null;
  nearby: boolean;
};

// Never more than three to choose from. What is done stays, then the braver one goes first
// and after that the one for the city. Once the personal one is done the dice change the
// braver one, so then it stays and the city one goes.
export function threeOf(all: ChoiceCard[]) {
  // A quest as a pair is always one of them, and first.
  const cards = [...all.filter((c) => c.with), ...all.filter((c) => !c.with)];
  const ownDone = cards.some((c) => c.kind === 'own' && c.done);
  let left = cards;
  for (const kind of ownDone ? (['city', 'brave', 'own'] as const) : (['brave', 'city', 'own'] as const)) {
    if (left.length > 3) left = left.filter((c) => c.kind !== kind || c.done || c.with);
  }
  // A day at home with many cards: the last open ones wait.
  for (let i = left.length - 1; i >= 0 && left.length > 3; i--) {
    if (!left[i].done && !left[i].with) left = left.filter((_, n) => n !== i);
  }
  return left;
}

export type RingDay = { date: string; done: number; free: boolean; sick: boolean };
export type RingWeek = { goal: number; done: number; days: RingDay[] };
export type TimeCredit = { id?: string; source: 'quest' | 'event' | 'free'; minutes: number; starts_at: string; ends_at: string };

export type Choices = {
  date: string;
  city_id: CityId;
  cards: ChoiceCard[];
  done: number;
  max: number;
  bad_weather: boolean | null;
  sick: boolean;
  dark?: boolean; // the sun is down in the city
  rolls_left?: number; // the dice, today
  month?: number; // days outside this month
  offline?: boolean; // the last known list, there was no internet
  invites?: QuestInvite[]; // friends who ask to do a quest together
  events?: { title: string; day: string; at: string }[]; // events done in the last weeks
  free_day: boolean;
  free_left: number;
  week: RingWeek;
  time: TimeCredit[];
  rules: Rules;
  test_mode: boolean;
};

export type VisitResult = {
  completion_id: string;
  title: string;
  time: TimeCredit | null;
  week: RingWeek;
  done: number;
  max: number;
  city_id: CityId;
  places: number;
  on_map: boolean;
  invite_code: string | null;
};

export type Audience = { friends: boolean; groups: string[] };
export type Proof = {
  photoBackPath: string;
  photoFrontPath: string;
  latitude: number | null;
  longitude: number | null;
  districtId: string | null;
  away: boolean;
  audience: Audience;
  lang: string;
  doneAt: string;
  clientId: string; // the same photos sent twice count once
  note?: string; // what someone wrote about it
};

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data as T;
}

export const fetchChoices = (lang: string, badWeather: boolean | null) =>
  call<Choices>('get_choices', { p_lang: lang, p_bad_weather: badWeather });
export const declineFriendsQuest = (lang: string) => call<Choices>('decline_friends_quest', { p_lang: lang });
// Another quest instead of the personal one. `rolled` is its id.
export const rollChoice = (lang: string) => call<Choices & { rolled: string }>('roll_choice', { p_lang: lang });
export const setSickDay = (lang: string) => call<Choices>('set_sick_day', { p_lang: lang });
export const takeFreeDay = (lang: string) => call<Choices>('take_free_day', { p_lang: lang });
export const resetChoices = () => call<void>('admin_reset_choices');

export const fetchRules = () => call<Rules>('get_my_rules');
export const saveRules = (changes: Partial<Rules>) =>
  call<Rules>('set_my_rules', {
    p_minutes: changes.minutes ?? null,
    p_weekly_goal: changes.weekly_goal ?? null,
    p_interests: changes.interests ?? null,
    p_openness: changes.openness ?? null,
    p_lock_wanted: changes.lock_wanted ?? null,
    p_nearby: changes.nearby ?? null,
  });

export const sendNearbyPosition = (latitude: number, longitude: number) =>
  call<void>('set_nearby_position', { p_latitude: latitude, p_longitude: longitude });

const proofArgs = (p: Proof) => ({
  p_photo_back_path: p.photoBackPath,
  p_photo_front_path: p.photoFrontPath,
  p_latitude: p.latitude,
  p_longitude: p.longitude,
  p_district_id: p.districtId,
  p_away: p.away,
  p_for_friends: p.audience.friends,
  p_group_ids: p.audience.groups,
  p_lang: p.lang,
  p_done_at: p.doneAt,
  p_client_id: p.clientId,
  ...(p.note ? { p_note: p.note } : null),
});

export const completeChoice = (questId: string, accuracy: number | null, tagged: string[], proof: Proof) =>
  call<VisitResult>('complete_choice', {
    ...proofArgs(proof),
    p_quest_id: questId,
    p_accuracy_m: accuracy,
    p_tagged_user_ids: tagged.length ? tagged : null,
  });

// A quest someone made up. Counts like the others, once the dice are used up.
export const completeOwn = (title: string, accuracy: number | null, tagged: string[], proof: Proof) =>
  call<VisitResult>('complete_choice', {
    ...proofArgs(proof),
    p_quest_id: null,
    p_title: title,
    p_accuracy_m: accuracy,
    p_tagged_user_ids: tagged.length ? tagged : null,
  });

export const completeEvent = (event: { title: string; startsAt: string; endsAt: string | null }, proof: Proof) =>
  call<VisitResult>('complete_event', {
    ...proofArgs(proof),
    p_title: event.title,
    p_starts_at: event.startsAt,
    p_ends_at: event.endsAt,
  });

// ---------- The week in photos ----------

export type WeekPhoto = { id: string; day: string; city?: CityId | null; back: string; title: string };
export type WeekReview = { week: string; quests: number; days: number; places: number; photos: WeekPhoto[] };

// `week`: any day of it. Null is this week.
export const fetchWeekReview = (week: string | null, lang: string) => call<WeekReview>('get_week_review', { p_week: week, p_lang: lang });

// ---------- Photos on the city map ----------

export type PhotoPlace = { completion_id: string; latitude: number; longitude: number; day: string; title: string; photo: string };
export type PhotoMap = { city_id: CityId; places_in_city: number; places: PhotoPlace[] };

export const fetchPhotoMap = (lang: string) => call<PhotoMap>('get_photo_map', { p_lang: lang });

// Files of uploads that were cut off, a few days old.
export const fetchLoosePhotos = () => call<string[]>('my_loose_photos');
