-- =====================================================================
-- Quo – 20 example quests for Vienna and Graz (German + English)
-- Run once after the migration (supabase db reset does it automatically).
-- city_id null = available in every city.
-- To add a language: add rows with language 'fr', 'it', ... to quest_translations.
-- =====================================================================

insert into public.quests
  (slug, tier, xp, city_id, latitude, longitude, radius_m, district_id, duration_minutes)
values
  -- Easy (10 XP)
  ('easy-new-street',        'easy',          10, null,     null,    null,    null, null,        15),
  ('easy-new-cafe',          'easy',          10, null,     null,    null,    null, null,        20),
  ('easy-look-up',           'easy',          10, null,     null,    null,    null, null,        10),
  ('easy-park-bench',        'easy',          10, null,     null,    null,    null, null,        10),
  ('easy-street-art',        'easy',          10, null,     null,    null,    null, null,        15),
  -- Explore (25 XP)
  ('vie-naschmarkt',         'explore',       25, 'vienna', 48.1985, 16.3635, 150, 'vienna-04', 40),
  ('vie-donauinsel',         'explore',       25, 'vienna', 48.2300, 16.4120, 400, 'vienna-22', 45),
  ('vie-gloriette',          'explore',       25, 'vienna', 48.1782, 16.3087, 120, 'vienna-13', 60),
  ('graz-uhrturm',           'explore',       25, 'graz',   47.0736, 15.4374, 120, 'graz-01',   40),
  ('graz-murinsel',          'explore',       25, 'graz',   47.0732, 15.4335,  80, 'graz-04',   20),
  ('explore-tram-end',       'explore',       25, null,     null,    null,    null, null,        60),
  -- Social Light (40 XP)
  ('social-ask-tip',         'social_light',  40, null,     null,    null,    null, null,        15),
  ('social-compliment',      'social_light',  40, null,     null,    null,    null, null,        10),
  ('vie-stephansplatz-music','social_light',  40, 'vienna', 48.2085, 16.3731, 150, 'vienna-01', 20),
  ('graz-hauptplatz-photo',  'social_light',  40, 'graz',   47.0710, 15.4382, 100, 'graz-01',   20),
  -- Brave (75 XP)
  ('brave-open-stage',       'brave',         75, null,     null,    null,    null, null,       120),
  ('brave-new-group',        'brave',         75, null,     null,    null,    null, null,        90),
  ('vie-prater-ride',        'brave',         75, 'vienna', 48.2166, 16.3959, 300, 'vienna-02', 60),
  -- Boss, weekly (200 XP)
  ('boss-vie-three-districts','boss',        200, 'vienna', null,    null,    null, null,       180),
  ('boss-graz-sunrise',      'boss',         200, 'graz',   47.0760, 15.4370, 200, 'graz-01',   90)
on conflict (slug) do nothing;

insert into public.quest_translations (quest_id, language, title, description)
select q.id, t.language, t.title, t.description
from (values
  ('easy-new-street', 'de', 'Neue Straße',
   'Geh durch eine Straße, in der du noch nie warst, und fotografier, was dir dort auffällt.'),
  ('easy-new-street', 'en', 'New street',
   'Walk down a street you have never been on and photograph whatever stands out.'),

  ('easy-new-cafe', 'de', 'Neues Café',
   'Hol dir einen Kaffee oder Tee in einem Café, in dem du noch nie warst.'),
  ('easy-new-cafe', 'en', 'New café',
   'Get a coffee or tea at a café you have never been to.'),

  ('easy-look-up', 'de', 'Schau nach oben',
   'Such unterwegs das Haus mit dem schönsten Dach.'),
  ('easy-look-up', 'en', 'Look up',
   'Find the house with the best roof on your way.'),

  ('easy-park-bench', 'de', 'Fünf Minuten Bank',
   'Setz dich fünf Minuten auf eine Parkbank und lass das Handy in der Tasche. Danach machst du das Foto.'),
  ('easy-park-bench', 'en', 'Five minute bench',
   'Sit on a park bench for five minutes with your phone in your pocket. Take the photo afterwards.'),

  ('easy-street-art', 'de', 'Street Art',
   'Such ein Graffiti oder einen Sticker, der dir gefällt.'),
  ('easy-street-art', 'en', 'Street art',
   'Find some graffiti or a sticker you like.'),

  ('vie-naschmarkt', 'de', 'Naschmarkt',
   'Kauf dir am Naschmarkt etwas zu essen, das du noch nie probiert hast.'),
  ('vie-naschmarkt', 'en', 'Naschmarkt',
   'Buy something to eat at the Naschmarkt that you have never tried.'),

  ('vie-donauinsel', 'de', 'Donauinsel',
   'Geh auf der Donauinsel 20 Minuten am Wasser entlang.'),
  ('vie-donauinsel', 'en', 'Danube Island',
   'Walk along the water on the Danube Island for 20 minutes.'),

  ('vie-gloriette', 'de', 'Rauf zur Gloriette',
   'Geh im Schlosspark Schönbrunn bis ganz rauf zur Gloriette und fotografier die Aussicht.'),
  ('vie-gloriette', 'en', 'Up to the Gloriette',
   'Walk all the way up to the Gloriette in the Schönbrunn park and photograph the view.'),

  ('graz-uhrturm', 'de', 'Rauf zum Uhrturm',
   'Geh zu Fuß auf den Schlossberg bis zum Uhrturm. Der Lift zählt nicht.'),
  ('graz-uhrturm', 'en', 'Up to the clock tower',
   'Walk up the Schlossberg to the clock tower. The lift does not count.'),

  ('graz-murinsel', 'de', 'Murinsel',
   'Geh auf die Murinsel und fotografier von dort aus die Mur.'),
  ('graz-murinsel', 'en', 'Murinsel',
   'Go to the Murinsel and photograph the river from there.'),

  ('explore-tram-end', 'de', 'Endstation',
   'Fahr mit der Straßenbahn bis zur Endstation und schau dich dort zehn Minuten um.'),
  ('explore-tram-end', 'en', 'Last stop',
   'Take a tram to the last stop and look around for ten minutes.'),

  ('social-ask-tip', 'de', 'Frag nach einem Tipp',
   'Frag in einem kleinen Geschäft, wo es in der Gegend am schönsten ist. Geh hin und mach dort dein Foto.'),
  ('social-ask-tip', 'en', 'Ask for a tip',
   'Ask in a small shop for the nicest spot in the area. Go there and take your photo.'),

  ('social-compliment', 'de', 'Kompliment',
   'Mach jemandem, den du nicht kennst, ein Kompliment. Fotografier danach, wo das war.'),
  ('social-compliment', 'en', 'Compliment',
   'Give someone you do not know a compliment. Then photograph where it happened.'),

  ('vie-stephansplatz-music', 'de', 'Straßenmusik',
   'Hör am Stephansplatz jemandem ein ganzes Lied lang beim Spielen zu und klatsch am Ende. Fotografier danach den Platz.'),
  ('vie-stephansplatz-music', 'en', 'Street music',
   'Listen to someone playing at Stephansplatz for a whole song and clap at the end. Then photograph the square.'),

  ('graz-hauptplatz-photo', 'de', 'Soll ich ein Foto machen?',
   'Biet am Hauptplatz jemandem an, ein Foto zu machen. Für deine Quest fotografierst du danach den Platz.'),
  ('graz-hauptplatz-photo', 'en', 'Want me to take that?',
   'Offer to take a photo for someone at the Hauptplatz. For your quest, photograph the square afterwards.'),

  ('brave-open-stage', 'de', 'Mitmachen',
   'Geh zu einem Pubquiz, einem Open Mic oder in eine Tanzstunde und mach mit.'),
  ('brave-open-stage', 'en', 'Join in',
   'Go to a pub quiz, an open mic or a dance class and take part.'),

  ('brave-new-group', 'de', 'Neue Leute',
   'Geh zu einem Lauftreff oder Sprachcafé, bei dem du noch niemanden kennst.'),
  ('brave-new-group', 'en', 'New people',
   'Go to a running group or language café where you do not know anyone yet.'),

  ('vie-prater-ride', 'de', 'Prater',
   'Fahr im Prater mit etwas, vor dem du ein bisschen Angst hast.'),
  ('vie-prater-ride', 'en', 'Prater',
   'Go on a Prater ride that scares you a little.'),

  ('boss-vie-three-districts', 'de', 'Drei Bezirke an einem Tag',
   'Geh an einem Tag in drei Wiener Bezirke, in denen du noch nie warst. Das Foto machst du im dritten.'),
  ('boss-vie-three-districts', 'en', 'Three districts in one day',
   'Go to three Vienna districts you have never been to, all in one day. Take the photo in the third.'),

  ('boss-graz-sunrise', 'de', 'Sonnenaufgang am Schlossberg',
   'Schau dir den Sonnenaufgang vom Schlossberg aus an.'),
  ('boss-graz-sunrise', 'en', 'Sunrise on the Schlossberg',
   'Watch the sunrise from the Schlossberg.')
) as t (slug, language, title, description)
join public.quests q on q.slug = t.slug
on conflict (quest_id, language) do nothing;
