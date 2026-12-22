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
   'Geh eine Straße entlang, in der du noch nie warst. Fotografiere das Detail, das dir als Erstes auffällt.'),
  ('easy-new-street', 'en', 'New street',
   'Walk down a street you have never been on. Take a photo of the first detail that catches your eye.'),

  ('easy-new-cafe', 'de', 'Neues Café',
   'Trink deinen Kaffee oder Tee heute an einem Ort, an dem du noch nie warst.'),
  ('easy-new-cafe', 'en', 'New café',
   'Have your coffee or tea today somewhere you have never been before.'),

  ('easy-look-up', 'de', 'Schau nach oben',
   'Finde auf deinem Weg die schönste Fassade, den schönsten Erker oder das schönste Dach.'),
  ('easy-look-up', 'en', 'Look up',
   'Find the most beautiful facade, bay window or roof on your way.'),

  ('easy-park-bench', 'de', 'Fünf Minuten Bank',
   'Setz dich fünf Minuten auf eine Parkbank, ohne aufs Handy zu schauen. Erst danach das Foto.'),
  ('easy-park-bench', 'en', 'Five minute bench',
   'Sit on a park bench for five minutes without looking at your phone. Take the photo afterwards.'),

  ('easy-street-art', 'de', 'Street-Art-Jagd',
   'Finde ein Graffiti, ein Wandbild oder einen Sticker, der dir gefällt.'),
  ('easy-street-art', 'en', 'Street art hunt',
   'Find a graffiti, mural or sticker you like.'),

  ('vie-naschmarkt', 'de', 'Naschmarkt-Runde',
   'Geh über den Naschmarkt und probier etwas, das du noch nie gegessen hast.'),
  ('vie-naschmarkt', 'en', 'Naschmarkt round',
   'Walk across the Naschmarkt and try something you have never eaten before.'),

  ('vie-donauinsel', 'de', 'Raus auf die Donauinsel',
   'Geh mindestens 20 Minuten an der Donau entlang. Fotografiere den Fluss, nicht die Leute.'),
  ('vie-donauinsel', 'en', 'Out to the Danube Island',
   'Walk along the Danube for at least 20 minutes. Photograph the river, not the people.'),

  ('vie-gloriette', 'de', 'Blick von der Gloriette',
   'Steig im Schlosspark Schönbrunn hinauf zur Gloriette und genieß den Blick über die Stadt.'),
  ('vie-gloriette', 'en', 'View from the Gloriette',
   'Climb up to the Gloriette in Schönbrunn Palace park and enjoy the view over the city.'),

  ('graz-uhrturm', 'de', 'Hoch zum Uhrturm',
   'Nimm die Stufen auf den Schlossberg bis zum Uhrturm. Wer den Lift nimmt, schummelt ein bisschen.'),
  ('graz-uhrturm', 'en', 'Up to the clock tower',
   'Take the stairs up the Schlossberg to the clock tower. Taking the lift is a little bit of cheating.'),

  ('graz-murinsel', 'de', 'Mitten auf der Mur',
   'Geh auf die Murinsel und hör dem Fluss eine Minute lang zu.'),
  ('graz-murinsel', 'en', 'In the middle of the Mur',
   'Go to the Murinsel and listen to the river for one minute.'),

  ('explore-tram-end', 'de', 'Bis zur Endstation',
   'Fahr mit einer Straßenbahn bis zur Endstation und erkunde zehn Minuten die Gegend.'),
  ('explore-tram-end', 'en', 'To the end of the line',
   'Ride a tram to the last stop and explore the area for ten minutes.'),

  ('social-ask-tip', 'de', 'Frag nach einem Tipp',
   'Frag jemanden in einem kleinen Geschäft nach dem Lieblingsort im Bezirk und geh hin. Fotografiere den Ort.'),
  ('social-ask-tip', 'en', 'Ask for a tip',
   'Ask someone in a small shop for their favourite spot in the district, then go there. Photograph the spot.'),

  ('social-compliment', 'de', 'Ein ehrliches Kompliment',
   'Mach einer Person, die du nicht kennst, ein ehrliches Kompliment. Fotografiere danach den Ort.'),
  ('social-compliment', 'en', 'An honest compliment',
   'Give an honest compliment to someone you do not know. Afterwards, take a photo of the place.'),

  ('vie-stephansplatz-music', 'de', 'Applaus am Stephansplatz',
   'Hör am Stephansplatz einem Straßenmusiker ein ganzes Lied lang zu und applaudiere. Fotografiere den Platz, nicht die Person.'),
  ('vie-stephansplatz-music', 'en', 'Applause at Stephansplatz',
   'Listen to a street musician at Stephansplatz for a whole song and applaud. Photograph the square, not the person.'),

  ('graz-hauptplatz-photo', 'de', 'Foto für Fremde',
   'Biete am Hauptplatz jemandem an, ein Foto für sie oder ihn zu machen. Dein Beweisfoto zeigt den Platz, nicht die Person.'),
  ('graz-hauptplatz-photo', 'en', 'A photo for strangers',
   'Offer to take a photo for someone at the Hauptplatz. Your proof shows the square, not the person.'),

  ('brave-open-stage', 'de', 'Bühne frei',
   'Geh zu einem Open Mic, Pub Quiz oder einer Tanzstunde und mach mit, statt nur zuzuschauen.'),
  ('brave-open-stage', 'en', 'Open stage',
   'Go to an open mic, pub quiz or dance class and join in instead of just watching.'),

  ('brave-new-group', 'de', 'Neue Gruppe',
   'Mach bei einem kostenlosen Lauftreff, Workshop oder Sprachcafé mit, bei dem du niemanden kennst.'),
  ('brave-new-group', 'en', 'New group',
   'Join a free running group, workshop or language café where you do not know anyone.'),

  ('vie-prater-ride', 'de', 'Prater-Mutprobe',
   'Fahr im Prater mit einem Fahrgeschäft, vor dem du Respekt hast.'),
  ('vie-prater-ride', 'en', 'Prater dare',
   'Take a ride at the Prater that you are a little scared of.'),

  ('boss-vie-three-districts', 'de', 'Drei Bezirke, ein Tag',
   'Besuche an einem Tag drei Wiener Bezirke, in denen du noch nie warst. Das Beweisfoto machst du im dritten.'),
  ('boss-vie-three-districts', 'en', 'Three districts, one day',
   'Visit three Vienna districts you have never been to, all in one day. Take the proof photo in the third one.'),

  ('boss-graz-sunrise', 'de', 'Sonnenaufgang am Schlossberg',
   'Steh früh auf und schau dir den Sonnenaufgang vom Schlossberg aus an.'),
  ('boss-graz-sunrise', 'en', 'Sunrise on the Schlossberg',
   'Get up early and watch the sunrise from the Schlossberg.')
) as t (slug, language, title, description)
join public.quests q on q.slug = t.slug
on conflict (quest_id, language) do nothing;
