-- Someone can write a line about a quest. The photo page asks a question that fits the quest.
-- And when nothing fits, not even after the last roll, people can do a quest of their own.

-- 1. What is new on a finished quest ------------------------------------------------

alter table public.quest_completions add column note text check (char_length(note) between 1 and 140);
alter table public.quest_completions drop constraint quest_completions_slot_check;
alter table public.quest_completions add constraint quest_completions_slot_check
  check (slot in ('main', 'easy', 'boss', 'pick', 'event', 'own'));

-- Stands for every quest that people make up. Its real title is `event_title` of the finished quest.
insert into public.quests (slug, tier, xp, duration_minutes, active) values ('own-quest', 'explore', 1, null, false);
insert into public.quest_translations (quest_id, language, title, description)
select q.id, v.lang, v.title, v.description from public.quests q
cross join (values ('de', 'Eigene Quest', 'Was du dir selbst ausgesucht hast.'), ('en', 'My own quest', 'Something you chose yourself.')) v(lang, title, description)
where q.slug = 'own-quest';

-- One line, without spaces around it. Nothing left: null.
create function private.clean_text(p_text text, p_max integer)
returns text
language sql immutable set search_path = ''
as $$ select nullif(btrim(left(btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g')), p_max)), '') $$;

-- 2. A question for every task ------------------------------------------------------

create table private.task_questions (
  task text primary key, -- like private.task_of
  de text not null,
  en text not null
);
alter table private.task_questions enable row level security;
revoke all on private.task_questions from public, anon, authenticated;

insert into private.task_questions (task, de, en)
select task, v.de, v.en from (values
  ('Wo bist du gelandet?', 'Where did you end up?', array['drei abbiegungen', 'drei mal abbiegen', 'drei ecken weiter', 'hundert schritte', 'links oder rechts', 'zu zweit verlaufen', 'der flachere weg', 'über den lendplatz', 'drei bezirke an einem tag', 'endstation', 'zwölfte haltestelle', 'zehntausend schritte']),
  ('Wonach hat''s gerochen?', 'What did it smell like?', array['der geruch', 'am rochusmarkt']),
  ('Wer wohnt da wohl?', 'Who do you think lives there?', array['schönste tür', 'hausnummern', 'das kleinste fenster', 'fensterform', 'hier würde ich wohnen', 'einmal außen rum', 'wer wohnt da oben?', 'als würdest du hier wohnen', 'dein zimmer', 'über den schaufenstern', 'drei farben', 'schau nach oben']),
  ('Was gibt''s?', 'What are you having?', array['einmal um die welt', 'frühstück draußen', 'picknick', 'der letzte rest', 'festessen', 'proviant', 'blind bestellen']),
  ('Würdest du wieder hingehen?', 'Would you go again?', array['neues café', 'kaffeepreis', 'neuer treffpunkt', 'lieblingsladen', 'lokaltipp', 'frag nach einem tipp', 'tipp gesucht', 'flohmarkt', 'ins museum']),
  ('Was kochst du damit?', 'What will you cook with it?', array['einmal über den markt', 'was kochen wir?']),
  ('Worum geht''s da?', 'What is it about?', array['plakat', 'was läuft gerade?', 'schwarzes brett']),
  ('Wie hat die Person reagiert?', 'How did they react?', array['kompliment', 'danke für damals', 'das passt zu dir']),
  ('Kam schon was zurück?', 'Any reply yet?', array['unser lied', 'lernpause', 'grüße von oben', 'für den lernabend', 'schick die aussicht', 'karte für oma', 'nur hier', 'rate mal, wo', 'kennst du das?', 'picknickplatz', 'wer kommt mit?', 'post von hier', 'wer ist wer?', 'zeichne weiter']),
  ('Was war die Antwort?', 'What was the answer?', array['anderes fach', 'wie alt?', 'wie hoch?', 'schön oder nicht?', 'eintritt frei', 'was fehlt hier?', 'was denkt es?', 'einen tag tauschen', 'so stellst du dir graz vor', 'vor der ersten vorlesung', 'wohin zuerst?', 'welche seite?', 'ein abend in graz', 'wer war am weitesten?', 'treffpunkt', 'schätzfrage', 'kreis oder dreieck', 'welcher weg zur uni?', 'welches museum?', 'eine farbe geschickt', 'von unten nach oben', 'woran erkennst du graz?']),
  ('Mit wem warst du da?', 'Who were you with?', array['abholen', 'auf den höchsten punkt', 'oben treffen', 'pause zu zweit', 'treffen in der mitte', 'treffen um drei', 'runde zu zweit', 'eine runde zu zweit', 'zu zweit am wasser', 'zusammen in die pause', 'zwei enden', 'zwei blicke', 'wer sitzt wo?', 'statue spielen', 'zwei seiten der stadt']),
  ('Wer hat gewonnen?', 'Who won?', array['eine runde im prater', 'rennen bis zur laterne', 'wer wirft weiter?', 'ich sehe was']),
  ('Was davon war gelogen?', 'Which part was a lie?', array['zwei wahrheiten, eine lüge', 'wahr oder erfunden']),
  ('Wie anstrengend war''s?', 'How hard was it?', array['zu fuß rauf', 'einmal bergauf', 'raus aus der stadt']),
  ('Was hast du gehört?', 'What did you hear?', array['hinhören', 'zehn minuten ohne musik']),
  ('Woran hast du gedacht?', 'What was on your mind?', array['fünf minuten bank', 'zwei minuten sitzen', 'wartezeit', 'zwanzig minuten im wald', 'blick aus dem fenster', 'fünf minuten oben', 'beste bank', 'am ufer entlang', 'ab in den wald', 'was treibt da?']),
  ('Was gefällt dir daran?', 'What do you like about it?', array['street art', 'wandbild', 'kunst auf der straße', 'kunst am bau', 'aufkleber', 'aufkleber und schlösser']),
  ('Hat es schon einen Namen?', 'Does it have a name yet?', array['neue erfindung', 'kugelbahn', 'handpuppe', 'zweite runde', 'schattentier', 'papierboot', 'papierflieger', 'ein gesicht', 'gesicht im stein', 'kunstkritik', 'dein museum']),
  ('Wie würde der Film heißen?', 'What would the film be called?', array['dein filmplakat', 'filmanfang', 'hier beginnt ein krimi', 'der haupteingang', 'abschiedsszene']),
  ('Wer tritt hier auf?', 'Who is playing here?', array['bühne frei', 'eine bühne im freien', 'dein konzert', 'festivalplakat']),
  ('Welches Lied war''s?', 'Which song was it?', array['tanzpause', 'dein ohrwurm']),
  ('Wohin würdest du fahren?', 'Where would you go?', array['reiseziel gesucht', 'weit weg', 'dein linienplan']),
  ('Was war neu für dich?', 'What was new to you?', array['neue straße', 'neue runde', 'seitengasse', 'anderer weg', 'unbekannter weg', 'der andere ausgang', 'hin und zurück']),
  ('Errät jemand, was das ist?', 'Can anyone guess what it is?', array['ganz nah', 'abgegriffen', 'zu groß', 'schrauben und steine', 'nur der schatten', 'kleingedruckt']),
  ('Wie ist das Wetter bei dir?', 'What is the weather like?', array['wetterbericht', 'der wind', 'glitzern', 'drei streifen', 'nur himmel und rand']),
  ('Hat sich das Warten gelohnt?', 'Was it worth the wait?', array['sonnenuntergang', 'was kommt durch?', 'wenn die türen aufgehen']),
  ('Was musst du gerade lernen?', 'What are you studying right now?', array['bester lernplatz', 'vor dem lernen', 'platz am fenster']),
  ('Was liest du gerade?', 'What are you reading?', array['leseecke', 'lesezeichen', 'beste aussicht']),
  ('Wie ist es geworden?', 'How did it turn out?', array['die andere hand', 'in einem strich', 'zeichnen im park', 'links gegen rechts', 'ohne worte', 'eure flagge', 'neues fach', 'spiegelschrift']),
  ('Hast du lang gesucht?', 'Did it take long to find?', array['dein buchstabe', 'dein anfangsbuchstabe', 'gleiche farbe', 'einer farbe folgen', 'etwas rotes', 'nur eine form', 'himmel mit ecken', 'in einer reihe', 'tierspuren', 'das verrückteste rad', 'pflanze im asphalt', 'pflanzen in der stadt', 'muster im boden', 'alte schilder', 'wappen gesucht', 'die inschrift', 'das landplagenbild', 'mozart gesucht', 'boot gesucht', 'wie spät ist es?', 'was wurde repariert?', 'versteckte stiege', 'blätter aus gold', 'drei buchstaben', 'türgriff', 'schief oder gerade?', 'laut', 'fahrradmeer', 'ein blatt', 'kein haus zu sehen', 'spiegelung', 'pfeile']),
  ('Was vermisst du am meisten?', 'What do you miss most?', array['von daheim']),
  ('Von wem ist das Rezept?', 'Whose recipe is it?', array['rezept von früher']),
  ('Warst du da schon mal drin?', 'Have you ever been inside?', array['der eingang', 'am eingang', 'treppe oder tür', 'die oper vom markt aus', 'premiere', 'vor dem theater', 'durchs lichtschwert', 'die rückseite', 'genau symmetrisch', 'uhr oder kreuz', 'karlskirche im rahmen', 'vor hundert jahren', 'vom vorplatz aus', 'aus der ferne', 'einmal rundherum', 'ein wort', 'zwischen den häusern', 'die blaue kurve', 'das forum', 'rote ziegel', 'zwei türme', 'ganz unten', 'die bibliothek von unten', 'vier seiten', 'steil nach oben'])
) v(de, en, tasks) cross join lateral unnest(v.tasks) task;

create function private.question_for(p_quest uuid, p_lang text)
returns text
language sql stable security definer set search_path = ''
as $$
  select case when p_lang = 'de' then coalesce(t.de, d.de) else coalesce(t.en, d.en) end
  from public.quests q
  left join private.task_questions t on t.task = private.task_of(q.id)
  cross join lateral (select
    case when q.needs_company then 'Mit wem warst du da?' when q.tier in ('social_light', 'brave') then 'Wie war das für dich?'
         when q.indoor then 'Wie ist es geworden?' else 'Was ist dir aufgefallen?' end as de,
    case when q.needs_company then 'Who were you with?' when q.tier in ('social_light', 'brave') then 'How was that for you?'
         when q.indoor then 'How did it turn out?' else 'What did you notice?' end as en) d
  where q.id = p_quest
$$;

-- The day as before, with a question for each quest and the ones someone made up and finished today.
create or replace function private.choices_json(p_user uuid, p_lang text)
returns jsonb
language sql security definer set search_path = ''
as $$
  select b.day || jsonb_build_object(
    'rolls_left', private.rolls_left(p_user),
    'cards', coalesce((
      select jsonb_agg(jsonb_set(x.card, '{quest,question}', coalesce(to_jsonb(private.question_for((x.card #>> '{quest,id}')::uuid, p_lang)), 'null')) order by x.n)
      from jsonb_array_elements(b.day -> 'cards') with ordinality x(card, n)), '[]') || coalesce((
      select jsonb_agg(jsonb_build_object('kind', 'mine', 'done', true, 'quest', private.quest_json(c.quest_id, p_lang) || jsonb_build_object(
        'id', c.id, 'title', private.completion_title(c.id, p_lang), 'indoor', false, 'needs_company', false, 'interests', '[]'::jsonb)) order by c.created_at)
      from public.quest_completions c
      where c.user_id = p_user and c.quest_date = private.today() and c.slot = 'own'), '[]'))
  from (select private.choices_json_base(p_user, p_lang) as day) b
$$;

-- 3. Finishing a quest --------------------------------------------------------------

drop function public.complete_choice(uuid, text, text, double precision, double precision, double precision, text, boolean, boolean, uuid[], uuid[], text, timestamptz, uuid);
drop function public.complete_event(text, timestamptz, timestamptz, text, text, double precision, double precision, text, boolean, boolean, uuid[], text, timestamptz, uuid);

-- With `p_title` it is a quest someone made up. That needs the dice to be used up on that day.
CREATE FUNCTION public.complete_choice(p_quest_id uuid, p_photo_back_path text, p_photo_front_path text, p_latitude double precision DEFAULT NULL::double precision, p_longitude double precision DEFAULT NULL::double precision, p_accuracy_m double precision DEFAULT NULL::double precision, p_district_id text DEFAULT NULL::text, p_away boolean DEFAULT false, p_for_friends boolean DEFAULT true, p_group_ids uuid[] DEFAULT NULL::uuid[], p_tagged_user_ids uuid[] DEFAULT NULL::uuid[], p_lang text DEFAULT 'de'::text, p_done_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_client_id uuid DEFAULT NULL::uuid, p_note text DEFAULT NULL::text, p_title text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  at timestamptz := private.done_at(p_done_at);
  c public.daily_choices;
  q public.quests;
  r public.user_rules := private.rules_of(uid);
  id uuid;
  visit uuid;
  tagged uuid;
  own text := private.clean_text(p_title, 60);
begin
  c := private.choices_on(uid, (at at time zone 'Europe/Vienna')::date);
  -- Sent twice because the first answer got lost.
  select x.id into id from public.quest_completions x where x.user_id = uid and x.client_id = p_client_id;
  if id is not null then return private.visit_result(uid, id, p_lang); end if;
  if p_title is not null then
    if own is null then raise exception 'TITLE_REQUIRED'; end if;
    if not private.is_admin() and coalesce(c.rolls, 0) < private.cfg_int('quests.rolls_per_day', 3) then raise exception 'QUEST_NOT_ASSIGNED'; end if;
    select * into q from public.quests where slug = 'own-quest';
  else
    select * into q from public.quests where quests.id = p_quest_id;
  end if;
  if q.id is null or own is null and not (q.id = any (array[c.city_quest_id, c.own_quest_id, c.brave_quest_id, c.friends_quest_id] || c.home_quest_ids || c.offered)) then
    raise exception 'QUEST_NOT_ASSIGNED';
  end if;
  if own is null and exists (select 1 from public.quest_completions x where x.user_id = uid and x.quest_date = c.quest_date and x.quest_id = q.id) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if private.done_on(uid, c.quest_date) >= private.max_quests() then raise exception 'DAY_FULL'; end if;
  if not q.indoor and not private.is_admin() then
    if p_latitude is null or p_longitude is null then raise exception 'LOCATION_REQUIRED'; end if;
    if not coalesce(p_away, false) then raise exception 'TOO_CLOSE_TO_HOME'; end if;
    if q.latitude is not null and private.distance_m(p_latitude, p_longitude, q.latitude, q.longitude)
       > q.radius_m + least(greatest(coalesce(p_accuracy_m, 0), 0), private.cfg_int('location.max_accuracy_bonus_m', 50)) then
      raise exception 'OUT_OF_RANGE';
    end if;
  end if;
  if cardinality(p_tagged_user_ids) > private.cfg_int('coop.max_tags', 3) then raise exception 'TOO_MANY_TAGS'; end if;
  if exists (select 1 from unnest(coalesce(p_tagged_user_ids, '{}')) t(id) where not private.are_friends(uid, t.id)) then
    raise exception 'NOT_FRIENDS';
  end if;

  -- A quest at home is not a place on the map.
  id := private.save_visit(uid, q.id, case when own is null then 'pick' else 'own' end, p_photo_back_path, p_photo_front_path,
    case when q.indoor then null else p_latitude end, case when q.indoor then null else p_longitude end,
    p_district_id, q.latitude is not null, p_for_friends, p_group_ids, own, c.quest_date, p_client_id);
  visit := id;
  update public.quest_completions x set note = private.clean_text(p_note, 140) where x.id = visit;
  insert into public.time_credits (id, user_id, quest_date, source, minutes, completion_id, starts_at, ends_at)
  values (coalesce(p_client_id, gen_random_uuid()), uid, c.quest_date, 'quest', r.minutes, id, at, private.midnight(c.quest_date));
  foreach tagged in array coalesce(p_tagged_user_ids, '{}') loop
    insert into public.completion_tags (completion_id, tagged_user_id) values (id, tagged) on conflict do nothing;
    if found and coalesce(p_for_friends, true) then
      perform private.notify(tagged, 'tagged', uid, jsonb_build_object('completion_id', id,
        'quest_title', private.completion_title(id, 'de')));
    end if;
  end loop;
  return private.visit_result(uid, id, p_lang);
end;
$$;

CREATE FUNCTION public.complete_event(p_title text, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone, p_photo_back_path text, p_photo_front_path text, p_latitude double precision DEFAULT NULL::double precision, p_longitude double precision DEFAULT NULL::double precision, p_district_id text DEFAULT NULL::text, p_away boolean DEFAULT false, p_for_friends boolean DEFAULT true, p_group_ids uuid[] DEFAULT NULL::uuid[], p_lang text DEFAULT 'de'::text, p_done_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_client_id uuid DEFAULT NULL::uuid, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  at timestamptz := private.done_at(p_done_at);
  c public.daily_choices := private.choices_on(uid, (at at time zone 'Europe/Vienna')::date);
  r public.user_rules := private.rules_of(uid);
  over timestamptz := coalesce(p_ends_at, p_starts_at + interval '2 hours');
  title text := left(btrim(coalesce(p_title, '')), 120);
  id uuid;
  visit uuid;
begin
  select x.id into id from public.quest_completions x where x.user_id = uid and x.client_id = p_client_id;
  if id is not null then return private.visit_result(uid, id, p_lang); end if;
  if title = '' or p_starts_at is null or p_starts_at > at + interval '1 hour'
     or over < at - interval '1 hour' or over < p_starts_at or over > p_starts_at + interval '24 hours' then
    raise exception 'EVENT_NOT_NOW';
  end if;
  if exists (select 1 from public.quest_completions x where x.user_id = uid and x.quest_date = c.quest_date and x.event_title = title) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if private.done_on(uid, c.quest_date) >= private.max_quests() then raise exception 'DAY_FULL'; end if;
  if not private.is_admin() then
    if p_latitude is null or p_longitude is null then raise exception 'LOCATION_REQUIRED'; end if;
    if not coalesce(p_away, false) then raise exception 'TOO_CLOSE_TO_HOME'; end if;
  end if;
  id := private.save_visit(uid, (select q.id from public.quests q where q.slug = 'event-visit'), 'event',
    p_photo_back_path, p_photo_front_path, p_latitude, p_longitude, p_district_id, false,
    p_for_friends, p_group_ids, title, c.quest_date, p_client_id);
  visit := id;
  update public.quest_completions x set note = private.clean_text(p_note, 140) where x.id = visit;
  over := greatest(over, at);
  insert into public.time_credits (id, user_id, quest_date, source, minutes, completion_id, starts_at, ends_at)
  values (coalesce(p_client_id, gen_random_uuid()), uid, c.quest_date, 'event', r.minutes, id, over,
          private.midnight((over at time zone 'Europe/Vienna')::date + 1));
  return private.visit_result(uid, id, p_lang);
end;
$$;

-- 4. Where the line is shown --------------------------------------------------------

drop function public.get_feed(text, timestamptz, integer);
drop function public.get_group_feed(uuid, text, timestamptz, integer);

CREATE FUNCTION public.get_feed(p_lang text DEFAULT 'de'::text, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 20)
 RETURNS TABLE(completion_id uuid, user_id uuid, username text, display_name text, avatar_path text, quest_title text, tier text, xp_awarded integer, location_verified boolean, photo_back_path text, photo_front_path text, created_at timestamp with time zone, flame_count integer, i_reacted boolean, comment_count integer, is_own boolean, tagged_users jsonb, streak integer, note text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select c.id, p.id, p.username, p.display_name, p.avatar_path,
         private.completion_title(c.id, p_lang),
         q.tier, c.xp_awarded, c.location_verified,
         c.photo_back_path, c.photo_front_path, c.created_at,
         (select count(*)::integer from public.reactions r where r.completion_id = c.id),
         exists (select 1 from public.reactions r
                 where r.completion_id = c.id and r.user_id = auth.uid()),
         (select count(*)::integer from public.comments cm
          where cm.completion_id = c.id and cm.moderation_status = 'visible'
            and not private.is_blocked(auth.uid(), cm.user_id)),
         c.user_id = auth.uid(),
         coalesce((select jsonb_agg(jsonb_build_object('id', tp.id, 'display_name', tp.display_name))
                   from public.completion_tags t join public.profiles tp on tp.id = t.tagged_user_id
                   where t.completion_id = c.id and not private.is_blocked(auth.uid(), tp.id)),
                  '[]'::jsonb),
         private.effective_streak(p.current_streak, p.last_completed_on, p.streak_freezes), c.note
  from public.quest_completions c
  join public.profiles p on p.id = c.user_id
  join public.quests q on q.id = c.quest_id
  where (c.user_id = auth.uid()
         or (c.moderation_status = 'visible' and c.for_friends and private.are_friends(auth.uid(), c.user_id)))
    and not c.participant and private.photo_shown(c.moderation_status)
    and not private.is_banned(c.user_id)
    and private.post_is_open(c.created_at)
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

CREATE FUNCTION public.get_group_feed(p_group_id uuid, p_lang text DEFAULT 'de'::text, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 20)
 RETURNS TABLE(completion_id uuid, user_id uuid, username text, display_name text, avatar_path text, quest_title text, tier text, xp_awarded integer, location_verified boolean, photo_back_path text, photo_front_path text, created_at timestamp with time zone, flame_count integer, i_reacted boolean, comment_count integer, is_own boolean, tagged_users jsonb, streak integer, note text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
declare uid uuid := private.require_user();
begin
  if not private.in_group(uid, p_group_id) then raise exception 'GROUP_NOT_FOUND'; end if;
  return query
  select c.id, p.id, p.username, p.display_name, p.avatar_path,
         private.completion_title(c.id, p_lang), q.tier, c.xp_awarded, c.location_verified,
         c.photo_back_path, c.photo_front_path, c.created_at,
         (select count(*)::integer from public.reactions r where r.completion_id = c.id),
         exists (select 1 from public.reactions r where r.completion_id = c.id and r.user_id = uid),
         (select count(*)::integer from public.comments cm
          where cm.completion_id = c.id and cm.moderation_status = 'visible'
            and not private.is_blocked(uid, cm.user_id)),
         -- Names of tagged friends stay out of groups: they did not choose this audience.
         c.user_id = uid, '[]'::jsonb, 0, c.note
  from public.completion_groups cg
  join public.quest_completions c on c.id = cg.completion_id
  join public.profiles p on p.id = c.user_id
  join public.quests q on q.id = c.quest_id
  where cg.group_id = p_group_id and private.post_is_open(c.created_at)
    and not c.participant and private.photo_shown(c.moderation_status)
    and (c.user_id = uid or (c.moderation_status = 'visible' and c.created_at <= now()
         - private.group_delay((select g.kind from public.groups g where g.id = p_group_id))))
    and private.in_group(c.user_id, p_group_id)
    and not private.is_blocked(uid, c.user_id) and not private.is_banned(c.user_id)
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
end;
$$;

CREATE OR REPLACE FUNCTION public.get_completion(p_id uuid, p_lang text DEFAULT 'de'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  r jsonb;
begin
  select jsonb_build_object(
    'id', c.id, 'day', c.quest_date, 'created_at', c.created_at, 'is_own', c.user_id = uid, 'archived', c.moderation_status = 'archived',
    'title', private.completion_title(c.id, p_lang), 'note', c.note,
    'back', c.photo_back_path, 'front', c.photo_front_path)
  into r
  from public.quest_completions c
  where c.id = p_id and c.moderation_status not in ('removed', 'deleted')
    and (c.user_id = uid
         or (private.can_view_completion(c.id) and not private.is_blocked(uid, c.user_id)
             and not private.is_banned(c.user_id)));
  if r is null then
    raise exception 'NOT_FOUND';
  end if;
  return r;
end;
$$;

-- The team sees what someone wrote when a post was reported.
CREATE OR REPLACE FUNCTION public.admin_list_reports(p_status text DEFAULT 'open'::text, p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
begin
  perform private.require_staff();
  return coalesce((
    select jsonb_agg(x order by x.first_reported) from (
      select r.target_type, r.target_id,
             count(*) as report_count,
             jsonb_agg(distinct r.reason) as reasons,
             min(r.created_at) as first_reported,
             (array_agg(r.note order by r.created_at desc) filter (where r.note is not null))[1] as latest_note,
             case r.target_type
               when 'completion' then (
                 select jsonb_build_object('user_id', p.id, 'username', p.username,
                   'display_name', p.display_name, 'quest_title', private.completion_title(c.id, 'de'), 'note', c.note,
                   'photo_back_path', c.photo_back_path, 'photo_front_path', c.photo_front_path,
                   'moderation_status', c.moderation_status, 'created_at', c.created_at)
                 from public.quest_completions c join public.profiles p on p.id = c.user_id
                 where c.id = r.target_id and c.moderation_status <> 'deleted')
               when 'comment' then (
                 select jsonb_build_object('user_id', p.id, 'username', p.username,
                   'display_name', p.display_name, 'body', cm.body,
                   'moderation_status', cm.moderation_status, 'completion_id', cm.completion_id)
                 from public.comments cm join public.profiles p on p.id = cm.user_id
                 where cm.id = r.target_id)
               else (
                 select jsonb_build_object('user_id', p.id, 'username', p.username,
                   'display_name', p.display_name, 'banned', private.is_banned(p.id))
                 from public.profiles p where p.id = r.target_id)
             end as preview
      from public.reports r
      where r.status = coalesce(p_status, 'open')
      group by r.target_type, r.target_id
      order by min(r.created_at)
      limit least(greatest(coalesce(p_limit, 50), 1), 200)
    ) x
  ), '[]'::jsonb);
end;
$$;

CREATE OR REPLACE FUNCTION public.admin_get_user(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  p public.profiles;
begin
  perform private.require_staff();
  select * into p from public.profiles where id = p_user_id;
  if not found then
    raise exception 'USER_NOT_FOUND';
  end if;
  return jsonb_build_object(
    'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_path', p.avatar_path,
    'city_id', p.city_id, 'courage_level', p.courage_level, 'language', p.language,
    'created_at', p.created_at, 'onboarding_completed_at', p.onboarding_completed_at,
    'xp_total', p.xp_total, 'level', public.level_for_xp(p.xp_total),
    'current_streak', private.effective_streak(p.current_streak, p.last_completed_on, p.streak_freezes),
    'longest_streak', p.longest_streak, 'streak_freezes', p.streak_freezes,
    'invite_code', p.invite_code,
    'role', (select a.role from public.admins a where a.user_id = p.id),
    'ban', (select jsonb_build_object('reason', b.reason, 'banned_until', b.banned_until,
                                      'created_at', b.created_at)
            from public.user_bans b where b.user_id = p.id
              and (b.banned_until is null or b.banned_until > now())),
    'quests_count', (select count(*) from public.quest_completions where user_id = p.id),
    'friends_count', (select count(*) from public.friendships
                      where status = 'accepted' and p.id in (requester_id, addressee_id)),
    'invited_count', (select count(*) from public.referrals where inviter_id = p.id),
    'invited_by', (select jsonb_build_object('id', i.id, 'username', i.username)
                   from public.referrals r join public.profiles i on i.id = r.inviter_id
                   where r.invitee_id = p.id),
    'reports_against', (select count(*) from public.reports r
                        where (r.target_type = 'user' and r.target_id = p.id)
                           or (r.target_type = 'completion' and r.target_id in
                               (select id from public.quest_completions where user_id = p.id))
                           or (r.target_type = 'comment' and r.target_id in
                               (select id from public.comments where user_id = p.id))),
    'recent', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select c.id, c.created_at, c.quest_date, c.slot, c.xp_awarded, c.moderation_status,
               c.photo_back_path, c.photo_front_path,
               private.completion_title(c.id, 'de') as quest_title
        from public.quest_completions c where c.user_id = p.id
        order by c.created_at desc limit 10
      ) x
    ), '[]'::jsonb),
    'xp_log', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select e.amount, e.source, e.note, e.created_at from public.xp_events e
        where e.user_id = p.id order by e.created_at desc limit 20
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- A deleted photo takes its words with it.
CREATE OR REPLACE FUNCTION public.delete_photo(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  c public.quest_completions;
begin
  select * into c from public.quest_completions where id = p_id and user_id = uid and not participant for update;
  if c.id is null or c.moderation_status in ('removed', 'deleted') then raise exception 'NOT_FOUND'; end if;
  -- Someone reported it. It is already hidden from everyone, but the team has to see it first.
  if c.moderation_status = 'under_review' then raise exception 'PHOTO_UNDER_REVIEW'; end if;

  insert into private.deleted_files (name, user_id)
  select n, uid from unnest(array[c.photo_back_path, c.photo_front_path]) n where n <> ''
  on conflict (name) do nothing;
  update public.quest_completions
  set moderation_status = 'deleted', photo_back_path = '', photo_front_path = '', for_friends = false,
      note = null, event_title = case when slot = 'own' then null else event_title end where id = p_id;
  delete from public.completion_places where completion_id = p_id;
  delete from public.completion_groups where completion_id = p_id;
  delete from public.completion_tags where completion_id = p_id;
  delete from public.selfie_replies where completion_id = p_id;
  delete from public.reactions where completion_id = p_id;
  delete from public.comments where completion_id = p_id;
  delete from public.notifications where data ->> 'completion_id' = p_id::text;
  return to_jsonb(array[c.photo_back_path, c.photo_front_path]);
end;
$$;

revoke execute on function private.clean_text(text, integer), private.question_for(uuid, text) from public, anon, authenticated;
revoke execute on function public.complete_choice(uuid, text, text, double precision, double precision, double precision, text, boolean, boolean, uuid[], uuid[], text, timestamptz, uuid, text, text), public.complete_event(text, timestamptz, timestamptz, text, text, double precision, double precision, text, boolean, boolean, uuid[], text, timestamptz, uuid, text),
  public.get_feed(text, timestamptz, integer), public.get_group_feed(uuid, text, timestamptz, integer) from public, anon;
grant execute on function public.complete_choice(uuid, text, text, double precision, double precision, double precision, text, boolean, boolean, uuid[], uuid[], text, timestamptz, uuid, text, text), public.complete_event(text, timestamptz, timestamptz, text, text, double precision, double precision, text, boolean, boolean, uuid[], text, timestamptz, uuid, text),
  public.get_feed(text, timestamptz, integer), public.get_group_feed(uuid, text, timestamptz, integer) to authenticated;
