// Shapes of the data our database functions return.
// (Keep in sync with supabase/migrations. Tip for later: `npx supabase gen types`
// can generate the table types automatically.)

export type CityId = 'vienna' | 'graz';
export type CourageLevel = 1 | 2 | 3;
export type QuestTier = 'easy' | 'explore' | 'social_light' | 'brave' | 'boss';
export type StatName = 'courage' | 'curiosity' | 'social' | 'explorer';
export type Stats = Record<StatName, number>;

export type MyProfile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_path: string | null;
  city_id: CityId | null;
  courage_level: CourageLevel | null;
  language: string;
  onboarding_completed_at: string | null;
  created_at: string;
  birthdate: string | null;
  age_blocked: boolean;
};

export type Quest = {
  id: string;
  tier: QuestTier;
  xp: number;
  title: string;
  description: string;
  duration_minutes: number | null;
  district_id: string | null;
  district_name: string | null;
  latitude: number | null;
  longitude: number | null;
  radius_m: number | null;
};

export type Today = {
  date: string;
  main: Quest;
  easy: Quest;
  boss: Quest | null;
  completed_slot: 'main' | 'easy' | null;
  boss_completed: boolean;
};

export type Progress = {
  xp_total: number;
  level: number;
  level_xp_start: number;
  level_xp_next: number;
  current_streak: number;
  longest_streak: number;
  completed_today: boolean;
  streak_at_risk: boolean;
  week: { date: string; done: boolean }[];
  stats: Stats;
  places_count: number;
  districts_discovered: number;
  districts_total: number;
  month: {
    start: string;
    quests: number;
    xp: number;
    new_districts: number;
    active_days: number;
  };
};

export type CompletionResult = {
  completion_id: string;
  slot: 'main' | 'easy' | 'boss';
  xp_awarded: number;
  xp_total: number;
  level: number;
  level_up: boolean;
  streak: number;
  location_verified: boolean;
  stat_gains: Stats;
};

export type FriendshipStatus = 'friends' | 'request_sent' | 'request_received';

export type Friend = {
  friendship_id: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  status: FriendshipStatus;
  current_streak: number;
  level: number;
};

export type UserSearchResult = {
  id: string;
  username: string;
  display_name: string;
  friendship_status: FriendshipStatus | null;
};

export type BlockedUser = { user_id: string; username: string; display_name: string };

export type FeedItem = {
  completion_id: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  quest_title: string;
  tier: QuestTier;
  xp_awarded: number;
  location_verified: boolean;
  photo_back_path: string;
  photo_front_path: string;
  created_at: string;
  flame_count: number;
  i_reacted: boolean;
  comment_count: number;
  is_own: boolean;
};

export type Comment = {
  id: string;
  user_id: string;
  username: string;
  display_name: string;
  body: string;
  created_at: string;
  is_own: boolean;
};

export type Duel = {
  id: string;
  week_start: string;
  status: 'pending' | 'accepted';
  created_at: string;
  i_am_challenger: boolean;
  finished: boolean;
  opponent_id: string;
  opponent_username: string;
  opponent_display_name: string;
  opponent_avatar_path: string | null;
  my_xp: number;
  opponent_xp: number;
};

export type MapData = {
  places: {
    completion_id: string;
    latitude: number;
    longitude: number;
    district_id: string | null;
    quest_date: string;
    tier: QuestTier;
  }[];
  discovered_district_ids: string[];
};

export type ReportReason = 'inappropriate' | 'spam' | 'harassment' | 'privacy' | 'other';
export type ReportTarget = 'completion' | 'comment' | 'user';
