import { supabase } from '@/lib/supabase';

import type { CityId, QuestTier, ReportReason, ReportTarget, Stats } from './types';

// The admin area. Every function is checked again on the server
// (private.require_staff / require_admin) and written to the audit log.
// Moderators may: dashboard, reports, users, bans. Everything else: admins only.

export type StaffRole = 'admin' | 'moderator';
export type Localized = Partial<Record<'de' | 'en', string>>;

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data as T;
}

async function selectAll<T>(table: string, order: string, ascending = false): Promise<T[]> {
  const { data, error } = await supabase.from(table).select('*').order(order, { ascending });
  if (error) throw error;
  return (data ?? []) as T[];
}

// The same limits as for everyone else, for the admin who is signed in.
export const setLikeEveryone = (on: boolean) => rpc<void>('admin_like_everyone', { p_on: on });

// ---------- Dashboard ----------

export type Dashboard = {
  users_total: number;
  users_new_today: number;
  users_new_7d: number;
  active_today: number;
  active_7d: number;
  active_30d: number;
  completions_today: number;
  completions_7d: number;
  open_reports: number;
  referrals_7d: number;
  referrals_rewarded_7d: number;
  streaks_active: number;
  streaks_7plus: number;
  push_devices: number;
  banned: number;
  retention_d1: number | null;
  retention_d7: number | null;
  daily: { date: string; completions: number; active_users: number; new_users: number }[] | null;
  top_quests_7d: { id: string; slug: string; tier: QuestTier; title: string; count: number }[];
  by_city: { city_id: CityId | null; users: number }[];
};

export const fetchDashboard = () => rpc<Dashboard>('admin_get_dashboard');

// ---------- Growth ----------

// A ratio is null while fewer than five people are behind it.
export type Ratio = { pct: number | null; cohort: number };

export type Growth = {
  generated_at: string;
  active_7d: number;
  active_30d: number;
  activation: Ratio;
  retention: { d1: Ratio; d7: Ratio; d30: Ratio };
  quests_per_active: number | null;
  invites_per_active: number | null;
  reports_per_100_posts: number | null;
  posts_30d: number;
  by_city: { city_id: string; active_7d: number }[];
};

export const fetchGrowth = () => rpc<Growth>('admin_get_growth');

// ---------- Moderation ----------

export type ReportGroup = {
  target_type: ReportTarget;
  target_id: string;
  report_count: number;
  reasons: ReportReason[];
  first_reported: string;
  latest_note: string | null;
  preview: {
    user_id: string;
    username: string;
    display_name: string;
    quest_title?: string;
    note?: string | null;
    photo_back_path?: string;
    photo_front_path?: string;
    body?: string;
    moderation_status?: string;
    banned?: boolean;
  } | null; // null: the content was already deleted
};

export const fetchReports = (status: 'open' | 'resolved' | 'dismissed' = 'open') =>
  rpc<ReportGroup[]>('admin_list_reports', { p_status: status, p_limit: 100 });

export const resolveReports = (
  targetType: ReportTarget,
  targetId: string,
  action: 'dismiss' | 'remove',
  banDays?: number | null,
  note?: string,
) =>
  rpc<void>('admin_resolve_reports', {
    p_target_type: targetType,
    p_target_id: targetId,
    p_action: action,
    p_ban_days: banDays ?? null,
    p_note: note ?? null,
  });

// ---------- Users ----------

export type AdminUserRow = {
  id: string;
  username: string;
  display_name: string;
  city_id: CityId | null;
  created_at: string;
  xp_total: number;
  streak: number;
  invite_code: string;
  banned: boolean;
  role: StaffRole | null;
};

export type AdminUser = {
  id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  city_id: CityId | null;
  courage_level: number | null;
  language: string;
  created_at: string;
  onboarding_completed_at: string | null;
  xp_total: number;
  level: number;
  current_streak: number;
  longest_streak: number;
  streak_freezes: number;
  invite_code: string;
  role: StaffRole | null;
  ban: { reason: string | null; banned_until: string | null; created_at: string } | null;
  quests_count: number;
  friends_count: number;
  invited_count: number;
  invited_by: { id: string; username: string } | null;
  reports_against: number;
  recent: {
    id: string;
    created_at: string;
    quest_title: string;
    xp_awarded: number;
    moderation_status: string;
    photo_back_path: string | null; // only for reported photos
    photo_front_path: string | null;
  }[];
  xp_log: { amount: number; source: string; note: string | null; created_at: string }[];
};

export const searchUsers = (query: string) => rpc<AdminUserRow[]>('admin_search_users', { p_query: query });
export const fetchUser = (userId: string) => rpc<AdminUser>('admin_get_user', { p_user_id: userId });

export const banUser = (userId: string, days: number | null, reason: string, removeContent: boolean) =>
  rpc<void>('admin_ban_user', {
    p_user_id: userId,
    p_days: days,
    p_reason: reason || null,
    p_remove_content: removeContent,
  });
export const unbanUser = (userId: string) => rpc<void>('admin_unban_user', { p_user_id: userId });
export const adjustXp = (userId: string, amount: number, reason: string) =>
  rpc<number>('admin_adjust_xp', { p_user_id: userId, p_amount: amount, p_reason: reason });
export const grantFreezes = (userId: string, count: number) =>
  rpc<number>('admin_grant_freezes', { p_user_id: userId, p_count: count });
export const setRole = (userId: string, role: StaffRole | 'none') =>
  rpc<void>('admin_set_role', { p_user_id: userId, p_role: role });

// ---------- Remote config & feature flags ----------

export type ConfigRow = {
  key: string;
  value: unknown;
  description: string | null;
  is_public: boolean;
  updated_at: string;
};

export type FlagRow = {
  key: string;
  enabled: boolean;
  rollout_percent: number;
  cities: string[] | null;
  platforms: string[] | null;
  min_app_version: string | null;
  description: string | null;
  updated_at: string;
};

export const fetchConfig = () => selectAll<ConfigRow>('app_config', 'key', true);
export const setConfig = (key: string, value: unknown, description?: string | null, isPublic?: boolean) =>
  rpc<void>('admin_set_config', {
    p_key: key,
    p_value: value,
    p_description: description ?? null,
    p_is_public: isPublic ?? null,
  });
export const deleteConfig = (key: string) => rpc<void>('admin_delete_config', { p_key: key });

export const fetchFlags = () => selectAll<FlagRow>('feature_flags', 'key', true);
export const upsertFlag = (f: Omit<FlagRow, 'updated_at'>) =>
  rpc<void>('admin_upsert_flag', {
    p_key: f.key,
    p_enabled: f.enabled,
    p_rollout_percent: f.rollout_percent,
    p_cities: f.cities?.length ? f.cities : null,
    p_platforms: f.platforms?.length ? f.platforms : null,
    p_min_app_version: f.min_app_version || null,
    p_description: f.description || null,
  });
export const deleteFlag = (key: string) => rpc<void>('admin_delete_flag', { p_key: key });

// ---------- Banners & texts ----------

export type AnnouncementRow = {
  id: string;
  title: Localized;
  body: Localized;
  cta_label: Localized;
  cta_url: string | null;
  style: 'info' | 'event' | 'warning' | 'celebration';
  city_id: CityId | null;
  platforms: string[] | null;
  starts_at: string;
  ends_at: string | null;
  priority: number;
  dismissible: boolean;
  active: boolean;
};

export const fetchAnnouncements = () => selectAll<AnnouncementRow>('announcements', 'starts_at');
export const upsertAnnouncement = (a: Partial<AnnouncementRow>) =>
  rpc<string>('admin_upsert_announcement', { p: a });
export const deleteAnnouncement = (id: string) => rpc<void>('admin_delete_announcement', { p_id: id });

export type TranslationRow = { language: string; key: string; value: string; updated_at: string };
export const fetchTranslations = () => selectAll<TranslationRow>('translation_overrides', 'key', true);
// An empty value deletes the override (the text from the app is used again).
export const setTranslation = (language: string, key: string, value: string) =>
  rpc<void>('admin_set_translation', { p_language: language, p_key: key, p_value: value });

export const sendBroadcast = (title: Localized, body: Localized, cityId: CityId | null, url: string | null) =>
  rpc<number>('admin_send_broadcast', {
    p_title: title,
    p_body: body,
    p_city_id: cityId,
    p_url: url || null,
  });

export type BroadcastRow = {
  id: string;
  title: Localized;
  body: Localized;
  city_id: CityId | null;
  recipients: number;
  created_at: string;
};
export const fetchBroadcasts = () => selectAll<BroadcastRow>('broadcasts', 'created_at');

// ---------- Quests & live-ops ----------

type OutingFields = {
  kind: 'weekend' | 'campus' | 'city_events';
  partner: string | null;
  place: string;
  source_url: string | null;
  starts_at: string | null;
  ends_at: string | null;
  published: boolean;
};

export type AdminQuest = Partial<OutingFields> & {
  id: string;
  slug: string;
  tier: QuestTier;
  xp: number;
  city_id: CityId | null;
  place?: string | null;
  latitude: number | null;
  longitude: number | null;
  radius_m: number | null;
  district_id: string | null;
  duration_minutes: number | null;
  active: boolean;
  starts_on: string | null;
  ends_on: string | null;
  weight: number;
  title: string;
  translations: Record<string, { title: string; description: string }>;
  completions_7d: number;
  completions_total: number;
};

export const QUEST_LIMIT = 100;
type QuestSearch = { query?: string; filter?: string; city?: string; ids?: string[] };
// The catalogue has thousands of quests, so the server searches and limits.
export async function fetchQuests(lang: string, { query, filter, city, ids }: QuestSearch = {}) {
  const [quests, outings] = await Promise.all([
    rpc<AdminQuest[]>('admin_list_quests', {
      p_lang: lang, p_query: query || null, p_filter: filter ?? 'all', p_city: city || null, p_ids: ids ?? null, p_limit: QUEST_LIMIT,
    }),
    supabase.rpc('admin_outings'),
  ]);
  if (outings.error && outings.error.code !== 'PGRST202') throw outings.error;
  const byId: Record<string, OutingFields> = outings.data ?? {};
  return quests.map((quest) => {
    const outing = byId[quest.id];
    return outing ? { ...quest, ...outing, active: outing.published } : quest;
  });
}
export const publishOuting = (id: string, active: boolean) =>
  rpc<void>('admin_publish_outing', { p_id: id, p_active: active });
export const upsertQuest = (q: Record<string, unknown>) => rpc<string>(q.kind ? 'admin_save_outing' : 'admin_upsert_quest', { p: q });
export const setQuestActive = (questId: string, active: boolean) =>
  rpc<void>('admin_set_quest_active', { p_quest_id: questId, p_active: active });

export type ScheduleRow = {
  id: string;
  quest_date: string;
  slot: 'main' | 'easy' | 'boss';
  city_id: CityId | null;
  quest_id: string;
  note: string | null;
};
export async function fetchSchedule(fromDate: string): Promise<ScheduleRow[]> {
  const { data, error } = await supabase
    .from('quest_schedule')
    .select('*')
    .gte('quest_date', fromDate)
    .order('quest_date', { ascending: true });
  if (error) throw error;
  return (data ?? []) as ScheduleRow[];
}
export const scheduleQuest = (
  date: string,
  slot: ScheduleRow['slot'],
  questId: string,
  cityId: CityId | null,
  note: string | null,
  applyNow: boolean,
) =>
  rpc<string>('admin_schedule_quest', {
    p_quest_date: date,
    p_slot: slot,
    p_quest_id: questId,
    p_city_id: cityId,
    p_note: note,
    p_apply_now: applyNow,
  });
export const deleteSchedule = (id: string) => rpc<void>('admin_delete_schedule', { p_id: id });

export type TierRow = {
  id: QuestTier;
  default_xp: number;
  stat_courage: number;
  stat_curiosity: number;
  stat_social: number;
  stat_explorer: number;
  sort_order: number;
};
export const fetchTiers = () => selectAll<TierRow>('quest_tiers', 'sort_order', true);
export const updateTier = (tier: QuestTier, xp: number, stats: Partial<Stats> | null, applyToQuests: boolean) =>
  rpc<void>('admin_update_tier', {
    p_tier: tier,
    p_default_xp: xp,
    p_stats: stats,
    p_apply_to_quests: applyToQuests,
  });

export type BoostRow = {
  id: string;
  name: Localized;
  multiplier: number;
  tier: QuestTier | null;
  city_id: CityId | null;
  starts_at: string;
  ends_at: string;
  active: boolean;
};
export const fetchBoosts = () => selectAll<BoostRow>('xp_boosts', 'starts_at');
export const upsertBoost = (b: Partial<BoostRow>) => rpc<string>('admin_upsert_boost', { p: b });
export const deleteBoost = (id: string) => rpc<void>('admin_delete_boost', { p_id: id });

export type ChallengeRow = {
  id: string;
  title: Localized;
  description: Localized;
  city_id: CityId | null;
  target: number;
  reward_xp: number;
  starts_at: string;
  ends_at: string;
  active: boolean;
};
export const fetchChallengesAdmin = () => selectAll<ChallengeRow>('community_challenges', 'starts_at');
export const upsertChallenge = (c: Partial<ChallengeRow>) => rpc<string>('admin_upsert_challenge', { p: c });
export const deleteChallenge = (id: string) => rpc<void>('admin_delete_challenge', { p_id: id });

export type AchievementRow = {
  id: string;
  icon: string;
  title: Localized;
  description: Localized;
  kind: string;
  threshold: number;
  tier: QuestTier | null;
  reward_xp: number;
  active: boolean;
  sort_order: number;
};
export const fetchAchievementsAdmin = () => selectAll<AchievementRow>('achievements', 'sort_order', true);
export const upsertAchievement = (a: Partial<AchievementRow>) =>
  rpc<string>('admin_upsert_achievement', { p: a });

// ---------- Audit log ----------

export type AuditRow = {
  id: number;
  admin_id: string | null;
  action: string;
  target: string | null;
  details: unknown;
  created_at: string;
};
export async function fetchAuditLog(): Promise<AuditRow[]> {
  const { data, error } = await supabase
    .from('admin_audit_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as AuditRow[];
}
