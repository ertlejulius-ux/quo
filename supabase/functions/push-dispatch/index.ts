// Edge Function: sends push messages for new notifications.
//
// Called every minute by a cron job in the database (see docs/ADMIN.md, "Push").
// 1. takes up to 500 notifications that were not sent yet (claim_push_batch
//    respects the user's push settings and the "push_notifications" switch)
// 2. builds the text in the user's language (admins can change texts in
//    the admin area -> Texts, keys "push.<type>.title" / "push.<type>.body")
// 3. sends them through the Expo push service
// 4. removes phone tokens that are no longer valid
//
// Secrets (npx supabase secrets set ...):
//   PUSH_CRON_SECRET   random string; the cron job sends it as x-cron-secret
//   EXPO_ACCESS_TOKEN  optional, only if "enhanced push security" is on at expo.dev
// Deploy: npx supabase functions deploy push-dispatch --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2';

type Lang = 'de' | 'en';
type Row = {
  notification_id: string;
  user_id: string;
  type: string;
  data: Record<string, unknown> | null;
  actor_name: string | null;
  tokens: string[];
  language: string | null;
};

const TEXTS: Record<Lang, Record<string, { title: string; body: string }>> = {
  de: {
    friend_request: { title: 'Freundschaftsanfrage', body: '{name} will mit dir befreundet sein.' },
    friend_accepted: { title: 'Ihr seid jetzt Freunde', body: '{name} hat deine Anfrage angenommen.' },
    flame: { title: 'Neue Reaktion', body: '{name} hat auf deine Quest reagiert.' },
    comment: { title: 'Neuer Kommentar', body: '{name}: {comment}' },
    duel_challenge: { title: 'Duell!', body: '{name} fordert dich diese Woche heraus.' },
    duel_accepted: { title: 'Duell angenommen', body: '{name} macht mit.' },
    nudge: { title: '{name} wartet auf dich', body: 'Deine Quest für heute fehlt noch.' },
    tagged: { title: '{name} hat dich markiert', body: 'Bei „{quest}“. Markier {name} heute auch, dann bekommt ihr beide extra XP.' },
    coop_bonus: { title: 'Team-Bonus', body: 'Du und {name}: +{xp} XP.' },
    referral_joined: { title: '{name} ist jetzt dabei', body: 'Über deine Einladung.' },
    referral_reward: { title: '+{xp} XP', body: '{name} hat die erste Quest gemacht.' },
    achievement: { title: 'Neues Badge', body: '{badge}' },
    challenge_reached: { title: 'Ziel erreicht', body: 'Deine Stadt hat es geschafft. Du kannst dir deine XP abholen.' },
    broadcast: { title: 'Neuigkeiten', body: '' },
    event_invite: { title: 'Einladung', body: '{name} lädt dich ein: {event}' },
    event_yes: { title: '{name} ist dabei', body: '{event}' },
    quest_invite: { title: 'Quest zu zweit', body: '{name} will „{quest}“ mit dir machen.' },
    quest_yes: { title: '{name} macht mit', body: '{quest}' },
  },
  en: {
    friend_request: { title: 'New friend request', body: '{name} wants to be friends.' },
    friend_accepted: { title: "You're friends now", body: '{name} accepted your request.' },
    flame: { title: 'New reaction', body: '{name} reacted to your quest.' },
    comment: { title: 'New comment', body: '{name}: {comment}' },
    duel_challenge: { title: 'Duel!', body: '{name} challenges you this week.' },
    duel_accepted: { title: 'Duel accepted', body: '{name} is in.' },
    nudge: { title: '{name} is waiting for you', body: 'You still need to do your quest today.' },
    tagged: { title: '{name} tagged you', body: 'In “{quest}”. Tag {name} today too and you both get extra XP.' },
    coop_bonus: { title: 'Team bonus', body: 'You and {name}: +{xp} XP.' },
    referral_joined: { title: '{name} is in', body: 'Through your invite.' },
    referral_reward: { title: '+{xp} XP', body: '{name} finished their first quest.' },
    achievement: { title: 'New badge', body: '{badge}' },
    challenge_reached: { title: 'Goal reached', body: 'Your city made it. You can collect your XP.' },
    broadcast: { title: 'News', body: '' },
    event_invite: { title: 'Invitation', body: '{name} invites you: {event}' },
    event_yes: { title: '{name} is coming', body: '{event}' },
    quest_invite: { title: 'A quest together', body: '{name} wants to do “{quest}” with you.' },
    quest_yes: { title: '{name} is in', body: '{quest}' },
  },
};

// Where a tap on the message leads (the app reads "type" and the ids).
function deepLinkData(row: Row): Record<string, unknown> {
  const d = row.data ?? {};
  return {
    type: row.type,
    notification_id: row.notification_id,
    completion_id: d.completion_id ?? null,
    url: typeof d.url === 'string' ? d.url : null,
  };
}

function pick(value: unknown, lang: Lang): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const obj = value as Record<string, string>;
    return obj[lang] || obj.en || obj.de || Object.values(obj)[0] || '';
  }
  return '';
}

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? '');
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('PUSH_CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return json({ error: 'FORBIDDEN' }, 403);

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  // Text changes from the admin area (push.<type>.title / push.<type>.body).
  const { data: overrideRows } = await supabase
    .from('translation_overrides')
    .select('language, key, value')
    .like('key', 'push.%');
  const overrides = new Map<string, string>();
  for (const r of overrideRows ?? []) overrides.set(`${r.language}:${r.key}`, r.value);

  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  let sent = 0;
  const invalidTokens: string[] = [];

  for (let round = 0; round < 5; round++) {
    const { data, error } = await supabase.rpc('claim_push_batch', { p_limit: 500 });
    if (error) return json({ error: error.message }, 500);
    const rows = (data ?? []) as Row[];
    if (rows.length === 0) break;

    const messages: Record<string, unknown>[] = [];
    for (const row of rows) {
      const lang: Lang = row.language === 'en' ? 'en' : 'de';
      const base = TEXTS[lang][row.type] ?? TEXTS[lang].broadcast;
      const d = row.data ?? {};
      const vars = {
        name: row.actor_name ?? (lang === 'de' ? 'Jemand' : 'Someone'),
        xp: String(d.xp ?? ''),
        quest: String(d.quest_title ?? ''),
        comment: String(d.preview ?? d.body ?? '').slice(0, 120),
        event: String(d.event_title ?? ''),
        badge: pick(d.title, lang),
      };
      let title = overrides.get(`${lang}:push.${row.type}.title`) ?? base.title;
      let body = overrides.get(`${lang}:push.${row.type}.body`) ?? base.body;
      if (row.type === 'broadcast') {
        title = pick(d.title, lang) || title;
        body = pick(d.body, lang);
      }
      for (const to of row.tokens) {
        messages.push({
          to,
          title: fill(title, vars),
          body: fill(body, vars),
          sound: 'default',
          channelId: 'social',
          data: deepLinkData(row),
        });
      }
    }

    // Expo accepts up to 100 messages per request.
    for (let i = 0; i < messages.length; i += 100) {
      const chunk = messages.slice(i, i + 100);
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(chunk),
      });
      if (!res.ok) continue;
      const result = (await res.json()) as {
        data?: { status: string; details?: { error?: string } }[];
      };
      result.data?.forEach((ticket, index) => {
        if (ticket.status === 'ok') sent++;
        else if (ticket.details?.error === 'DeviceNotRegistered') {
          invalidTokens.push(chunk[index].to as string);
        }
      });
    }
    if (rows.length < 500) break;
  }

  if (invalidTokens.length > 0) {
    await supabase.rpc('remove_push_tokens', { p_tokens: invalidTokens });
  }
  return json({ sent, removed_tokens: invalidTokens.length });
});
