// Shapes of the data our database functions return.
// (Keep in sync with supabase/migrations. Tip for later: `npx supabase gen types`
// can generate the table types automatically.)

export type CityId = string;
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
  place?: string | null; // named place without a location check
  latitude: number | null;
  longitude: number | null;
  radius_m: number | null;
  // Extras from the server (live-ops): planned by the team, how many did it, XP boost.
  featured?: boolean;
  done_count?: number;
  boost_multiplier?: number;
  boosted_xp?: number;
};

export type ActiveBoost = {
  id: string;
  name: string | null;
  multiplier: number;
  tier: QuestTier | null;
  ends_at: string;
};

export type Today = {
  date: string;
  main: Quest;
  easy: Quest;
  boss: Quest | null;
  completed_slot: 'main' | 'easy' | null;
  boss_completed: boolean;
  rerolls_left?: number;
  alt_rolls?: number;
  alt_rolls_left?: number;
  test_mode?: boolean; // admins: no limits, no location proof
  boost?: ActiveBoost | null;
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
  today?: string; // Vienna calendar day, from the server
  week: WeekDay[];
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
  streak_freezes?: number;
  max_freezes?: number;
  next_milestone?: number | null;
  invite_code?: string;
  unread_notifications?: number;
  quests_total?: number;
  achievements_unlocked?: number;
};

export type UnlockedAchievement = {
  id: string;
  icon: string;
  title: string;
  description: string;
  reward_xp: number;
};

// One day of the current Monday-to-Sunday week.
// `frozen` and `joined` come from the server; older servers may not send them.
export type WeekDay = { date: string; done: boolean; frozen?: boolean; joined?: boolean };

export type CompletionResult = {
  together?: boolean;
  completion_id: string;
  slot: 'main' | 'easy' | 'boss';
  quest_title?: string;
  tier?: QuestTier;
  xp_awarded: number;
  base_xp?: number;
  boost_multiplier?: number;
  bonus_xp?: number;
  coop_xp?: number;
  coop_partners?: { id: string; display_name: string }[];
  referral_xp?: number;
  milestone?: { days: number; xp: number; freezes: number } | null;
  freeze_used?: boolean;
  streak_freezes?: number;
  achievements?: UnlockedAchievement[];
  xp_total: number;
  level: number;
  level_up: boolean;
  streak: number;
  location_verified: boolean;
  invite_code?: string;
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
  completed_today?: boolean;
  nudged_today?: boolean;
};

export type UserSearchResult = {
  id: string;
  username: string;
  display_name: string;
  friendship_status: FriendshipStatus | null;
};

export type BlockedUser = { user_id: string; username: string; display_name: string };

export type FeedEmoji = { post: string; glyph: string; total: number; mine: boolean };
export type FeedItem = {
  reactions?: FeedEmoji[];
  partner?: import('./together').Partner; // done as a pair
  completion_id: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  quest_title: string;
  note?: string | null; // what the person wrote about it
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
  tagged_users?: { id: string; display_name: string }[] | null;
  streak?: number;
};

export type Comment = {
  id: string;
  user_id: string;
  username: string;
  display_name: string;
  body: string;
  created_at: string;
  is_own: boolean;
  edited?: boolean;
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

// ---------- Growth ----------

export type InviteInfo = {
  code: string;
  username: string;
  link: string;
  invited: number;
  rewarded: number;
  inviter_xp: number;
  invitee_xp: number;
  inviter_freezes: number;
  can_redeem: boolean;
};

export type RedeemResult = {
  inviter_id: string;
  display_name: string;
  username: string;
  reward_xp: number;
  status: 'friends' | 'request_sent'; // a username only asks
};

export type FriendSuggestion = {
  id: string;
  username: string;
  display_name: string;
  mutual_count: number;
};

export type Relationship = 'self' | 'friends' | 'request_sent' | 'request_received' | null;

export type PublicProfile = {
  id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  city_id: CityId | null;
  relationship: Relationship;
  friendship_id: string | null;
  member_since: string;
  mutual_friends: number;
  // Only for friends and yourself:
  level?: number;
  xp_total?: number;
  current_streak?: number;
  longest_streak?: number;
  stats?: Stats;
  quests_count?: number;
  districts_count?: number;
  week_xp?: number;
  achievements?: { id: string; icon: string; title: string; unlocked_at: string }[];
  recent?: {
    completion_id: string;
    quest_title: string;
    tier: QuestTier;
    created_at: string;
    photo_back_path: string;
    photo_front_path: string;
  }[];
};

export type LeaderboardScope = 'week' | 'month' | 'all';

export type LeaderboardEntry = {
  rank: number;
  user_id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  xp: number;
  current_streak: number;
  is_me: boolean;
};

export type Achievement = {
  id: string;
  icon: string;
  kind: string;
  title: string;
  description: string;
  threshold: number;
  reward_xp: number;
  progress: number;
  unlocked_at: string | null;
};

export type Challenge = {
  id: string;
  title: string;
  description: string | null;
  city_id: CityId | null;
  target: number;
  reward_xp: number;
  starts_at: string;
  ends_at: string;
  ended: boolean;
  progress: number;
  my_count: number;
  claimed: boolean;
};

export type NotificationType =
  | 'friend_request'
  | 'friend_accepted'
  | 'flame'
  | 'comment'
  | 'duel_challenge'
  | 'duel_accepted'
  | 'nudge'
  | 'tagged'
  | 'coop_bonus'
  | 'referral_joined'
  | 'referral_reward'
  | 'achievement'
  | 'challenge_reached'
  | 'broadcast'
  | 'event_invite'
  | 'event_yes'
  | 'quest_invite'
  | 'quest_yes';

export type AppNotification = {
  id: string;
  type: NotificationType;
  created_at: string;
  read: boolean;
  data: Record<string, unknown> & {
    completion_id?: string;
    title?: string;
    body?: string;
    url?: string;
    xp?: number;
    count?: number;
  };
  actor: { id: string; display_name: string; username: string; avatar_path: string | null } | null;
};

export type NotificationCategory = 'social' | 'friends' | 'duels' | 'nudges' | 'news';
export type NotificationPrefs = Record<NotificationCategory, boolean>;

// ---------- Remote config (from get_app_bootstrap) ----------

export type AnnouncementStyle = 'info' | 'event' | 'warning' | 'celebration';

export type Announcement = {
  id: string;
  title: string | null;
  body: string | null;
  cta_label: string | null;
  cta_url: string | null;
  style: AnnouncementStyle;
  dismissible: boolean;
  ends_at: string | null;
};

export type Bootstrap = {
  server_time: string;
  today: string;
  config: Record<string, unknown>;
  flags: Record<string, boolean>;
  announcements: Announcement[];
  translations: Record<string, string>;
  force_update: boolean;
  update_available: boolean;
  store_url: string | null;
  maintenance: { enabled: boolean; message: string | null };
  staff_role: 'admin' | 'moderator' | null;
  banned: boolean;
};
