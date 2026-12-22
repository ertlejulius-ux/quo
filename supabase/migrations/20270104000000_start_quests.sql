-- 148 new quests for the first test: 45 each for Vienna and Graz, 58 that work anywhere.
-- City quests name their place but do not check the location.
-- Also: a quest someone saw and skipped pauses for a week.

alter table public.quests add column place text check (char_length(place) between 1 and 80);
comment on column public.quests.place is 'Shown on the quest, e.g. "Hoher Markt". The location is only checked when latitude is set.';

create or replace function private.quest_json(p_quest_id uuid, p_lang text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', q.id,
    'tier', q.tier,
    'xp', q.xp,
    'title', t.title,
    'description', t.description,
    'duration_minutes', q.duration_minutes,
    'district_id', q.district_id,
    'district_name', d.name,
    'place', q.place,
    'latitude', q.latitude,
    'longitude', q.longitude,
    'radius_m', q.radius_m
  )
  from public.quests q
  left join public.districts d on d.id = q.district_id
  left join lateral (
    select tr.title, tr.description
    from public.quest_translations tr
    where tr.quest_id = q.id
    order by case tr.language when p_lang then 0 when 'en' then 1 when 'de' then 2 else 3 end
    limit 1
  ) t on true
  where q.id = p_quest_id
$$;

insert into public.app_config (key, value, description) values
  ('quests.skip_pause_days', '7', 'Days before a quest that was shown but not done may come back.')
on conflict (key) do nothing;

create or replace function private.pick_quest(p_user uuid, p_city text, p_tiers text[], p_exclude uuid[])
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  -- Compare completed and assigned tasks in the last six weeks. A neutral prior
  -- protects new users. Keep at least 60% weight for exploration.
  with history as materialized (
    select old.tier, old.duration_minutes <= 20 as short_task, old.latitude is null as anywhere,
           case when c.quest_id = old.id then 1.0 when c.quest_id is not null then -0.5 else -0.15 end score
    from public.daily_assignments a join public.quests old on old.id=a.main_quest_id
    left join public.quest_completions c on c.user_id=a.user_id and c.quest_date=a.quest_date and c.slot in ('main','easy')
    where a.user_id=p_user and a.quest_date between private.today()-42 and private.today()-1
  ), shown as materialized (
    -- The alternative only counts when it was rolled; before that nobody sees it.
    select s.quest_id, max(s.quest_date) as last_day
    from public.daily_assignments a
    cross join lateral (values (a.main_quest_id, a.quest_date),
                               (case when a.alt_rolls > 0 then a.easy_quest_id end, a.quest_date)) s(quest_id, quest_date)
    where a.user_id = p_user and s.quest_id is not null and a.quest_date < private.today()
      and a.quest_date > private.today() - private.cfg_int('quests.skip_pause_days', 7)
    group by s.quest_id
  )
  select q.id
  from public.quests q
  left join shown on shown.quest_id = q.id
  cross join lateral (
    select coalesce(sum(score),0)/(4+count(*)) as affinity from history h
    where h.tier=q.tier and (h.short_task=(q.duration_minutes<=20) or h.anywhere=(q.latitude is null))
  ) pref
  where q.active
    and q.tier = any (p_tiers)
    and (q.city_id is null or q.city_id = p_city)
    and (q.starts_on is null or q.starts_on <= private.today())
    and (q.ends_on is null or q.ends_on >= private.today())
    and not (q.id = any (coalesce(p_exclude, '{}')))
  order by
    exists (
      select 1 from public.quest_completions c
      where c.user_id = p_user and c.quest_id = q.id
        and c.quest_date > private.today() - private.cfg_int('quests.repeat_cooldown_days', 30)
    ),
    -- Not shown lately comes first. If everything was shown, take the one from longest ago.
    coalesce(shown.last_day, '-infinity'::date),
    -ln(greatest(random(), 1e-9)) / (q.weight * greatest(0.6,1+pref.affinity*1.6))
  limit 1
$$;

with v (slug, tier, city_id, place, minutes, title_de, text_de, title_en, text_en) as (values
  ('start-vienna-01', 'explore', 'vienna', 'Hoher Markt', 10, 'Die Uhr als Brücke', 'Such die Ankeruhr. Zeig auf dem Foto, welche zwei Häuser sie verbindet.', 'The clock bridge', 'Find the Anker Clock. Show in your photo which two buildings it connects.'),
  ('start-vienna-02', 'explore', 'vienna', 'Riesenradplatz', 5, 'Ein Stück vom Rad', 'Fotografier das Riesenrad so, dass genau eine Gondel ins Bild passt.', 'A piece of the wheel', 'Photograph the Giant Ferris Wheel so that exactly one cabin fits in the picture.'),
  ('start-vienna-03', 'explore', 'vienna', 'Prater Hauptallee', 15, 'Zurück ohne Karte', 'Geh fünf Minuten die Hauptallee entlang. Dreh dich um und fotografier ein Merkmal, an dem du den Weg zurück erkennst.', 'Back without a map', 'Walk along the Hauptallee for five minutes. Turn around and photograph something that helps you find the way back.'),
  ('start-vienna-04', 'explore', 'vienna', 'Stadtpark', 10, 'Im Takt', 'Such Johann Strauss mit seiner Geige. Fotografier ihn und spiel im Selfie ein anderes Luftinstrument.', 'In time', 'Find Johann Strauss with his violin. Photograph him and play a different air instrument in your selfie.'),
  ('start-vienna-05', 'social_light', 'vienna', 'Yppenplatz', 10, 'Eure zwei Farben', 'Lass dir eine Farbe schicken. Fotografier am Yppenplatz etwas in dieser Farbe direkt neben deiner Lieblingsfarbe.', 'Your two colours', 'Ask someone to send you a colour. At Yppenplatz, photograph something in that colour right next to your favourite colour.'),
  ('start-vienna-06', 'explore', 'vienna', 'Karlsplatz', 10, 'Die zwei Pavillons', 'Such an beiden Otto-Wagner-Pavillons das gleiche Muster. Fotografier es an einem davon.', 'The two pavilions', 'Find the same pattern on both Otto Wagner pavilions. Photograph it on one of them.'),
  ('start-vienna-07', 'explore', 'vienna', 'Resselpark', 5, 'Karlskirche im Rahmen', 'Fotografier die Kuppel der Karlskirche im Resselpark zwischen zwei Ästen.', 'Karlskirche in a frame', 'In Resselpark, photograph the dome of Karlskirche between two branches.'),
  ('start-vienna-08', 'explore', 'vienna', 'MuseumsQuartier', 10, 'Das fehlende Plakat', 'Mach im Hof ein Foto für ein erfundenes Festival. Lass im Bild oben Platz für den Namen.', 'The missing poster', 'Take a photo in the courtyard for a made-up festival. Leave room for the name at the top.'),
  ('start-vienna-09', 'explore', 'vienna', 'Spittelberg', 15, 'Drei Ecken weiter', 'Bieg von der Spittelberggasse aus dreimal ab. Fotografier das Straßenschild an deinem Ziel.', 'Three corners on', 'Starting from Spittelberggasse, turn three times. Photograph the street sign where you end up.'),
  ('start-vienna-10', 'social_light', 'vienna', 'Maria-Theresien-Platz', 10, 'Welches Museum?', 'Stell dich am Maria-Theresien-Platz zwischen die beiden Museen. Lass jemanden links oder rechts wählen und fotografier das Museum auf dieser Seite.', 'Which museum?', 'Stand between the two museums on Maria-Theresien-Platz. Let someone pick left or right and photograph the museum on that side.'),
  ('start-vienna-11', 'explore', 'vienna', 'Secession', 10, 'Blätter aus Gold', 'Such unter der goldenen Kuppel der Secession noch ein Blatt an der Fassade. Fotografier es.', 'Leaves of gold', 'Under the golden dome of the Secession, find another leaf on the facade. Photograph it.'),
  ('start-vienna-12', 'explore', 'vienna', 'Hundertwasserhaus', 10, 'Schief oder gerade?', 'Such zwischen den bunten Formen am Hundertwasserhaus eine gerade Linie. Richte das Foto genau daran aus.', 'Crooked or straight?', 'Find a straight line among the colourful shapes of the Hundertwasserhaus. Line your photo up with it.'),
  ('start-vienna-13', 'explore', 'vienna', 'Donaukanal, Schwedenplatz', 5, 'Eine Welle aus Papier', 'Falte einen Zettel wie eine Ziehharmonika. Fotografier deine Papierwellen in der Hand vor dem Donaukanal.', 'A paper wave', 'Fold a piece of paper like an accordion. Photograph your paper waves in your hand in front of the Danube Canal.'),
  ('start-vienna-14', 'explore', 'vienna', 'Parlament bis Burgtheater', 20, 'Am Ring entlang', 'Spazier vom Parlament zum Burgtheater. Zeig unterwegs die Stelle, an der du am liebsten kurz stehen bleibst.', 'Along the Ring', 'Walk from the Parliament to the Burgtheater. Show the spot on the way where you most like to stop for a moment.'),
  ('start-vienna-15', 'social_light', 'vienna', 'Karmelitermarkt', 10, 'Was kochen wir?', 'Frag jemanden, was ihr aus einer einzigen Zutat vom Karmelitermarkt kochen würdet. Fotografier die Zutat am Marktstand.', 'What are we cooking?', 'Ask someone what the two of you would cook with a single ingredient from Karmelitermarkt. Photograph the ingredient at the stall.'),
  ('start-vienna-16', 'explore', 'vienna', 'Freyung', 10, 'Über den Dächern Wiens', 'Fotografier den Austriabrunnen auf der Freyung so, dass die Figur ganz oben über den Dächern steht.', 'Above the roofs of Vienna', 'Photograph the Austria Fountain on Freyung so that the figure at the top stands above the roofs.'),
  ('start-vienna-17', 'explore', 'vienna', 'Strudlhofstiege', 10, 'Die nächste Kurve', 'Fotografier die Strudlhofstiege von unten so, dass das Geländer wie eine gezeichnete Linie wirkt.', 'The next bend', 'Photograph the Strudlhofstiege from below so that the railing looks like a drawn line.'),
  ('start-vienna-18', 'explore', 'vienna', 'Schwarzenbergplatz', 10, 'Filmanfang', 'Mach eine erste Filmszene mit dem Hochstrahlbrunnen im Bild. Im Selfie spielst du die Hauptrolle.', 'Opening scene', 'Shoot the first scene of a film with the Hochstrahlbrunnen fountain in the picture. You play the lead in the selfie.'),
  ('start-vienna-19', 'explore', 'vienna', 'Rathauspark', 15, 'Zwei Hälften', 'Geh eine kleine Runde auf jeder Seite des Rathausplatzes. Fotografier die Hälfte des Parks, die dir besser gefällt.', 'Two halves', 'Walk a small loop on each side of Rathausplatz. Photograph the half of the park you like better.'),
  ('start-vienna-20', 'social_light', 'vienna', 'Sigmund-Freud-Park', 10, 'Lernpause', 'Fotografier die Votivkirche vom Park aus für jemanden, der gerade viel lernen muss. Schick der Person dazu einen lieben Satz.', 'Study break', 'From the park, photograph the Votivkirche for someone who has a lot to study right now. Send them the photo with a nice message.'),
  ('start-vienna-21', 'explore', 'vienna', 'Michaelerplatz', 10, 'Unter dem Platz', 'Such die alten Mauern in der Mitte des Michaelerplatzes. Fotografier sie zusammen mit den Häusern am Platz.', 'Below the square', 'Find the old walls in the middle of Michaelerplatz. Photograph them together with the buildings on the square.'),
  ('start-vienna-22', 'explore', 'vienna', 'WU Campus', 10, 'Die Bibliothek schwebt', 'Fotografier die Bibliothek am WU-Campus von unten, bis der Teil über dem Eingang zu schweben scheint.', 'The floating library', 'Photograph the library on the WU campus from below until the part above the entrance seems to float.'),
  ('start-vienna-23', 'explore', 'vienna', 'Hauptbahnhof', 5, 'Reiseziel gesucht', 'Denk dir für den Hauptbahnhof ein Reiseziel aus. Fotografier den Bahnhof von außen und spiel im Selfie das Wetter dort nach.', 'Destination wanted', 'Make up a destination for a trip from the main station. Photograph the station from outside and act out the weather there in your selfie.'),
  ('start-vienna-24', 'explore', 'vienna', 'Augarten', 15, 'Immer geradeaus', 'Folge tagsüber einer Allee im Augarten bis zur zweiten Kreuzung. Schau zurück und zeig den Weg, den du gekommen bist.', 'Straight ahead', 'During the day, follow an avenue in the Augarten to the second crossing. Look back and show the way you came.'),
  ('start-vienna-25', 'social_light', 'vienna', 'Neuer Markt', 10, 'Wer ist wer?', 'Such am Donnerbrunnen eine Figur, die zu jemandem aus deinem Freundeskreis passt. Schick der Person das Foto und lass sie den Grund erraten.', 'Who is who?', 'Find a figure on the Donnerbrunnen fountain that reminds you of a friend. Send them the photo and let them guess why.'),
  ('start-vienna-26', 'explore', 'vienna', 'Burggarten', 10, 'Mozart gesucht', 'Such tagsüber Mozart im Burggarten. Geh ein paar Schritte zurück und fotografier das Denkmal mit möglichst viel Park.', 'Looking for Mozart', 'During the day, find Mozart in the Burggarten. Take a few steps back and photograph the monument with as much park as possible.'),
  ('start-vienna-27', 'explore', 'vienna', 'Donaupark', 5, 'Turm zwischen zwei Fingern', 'Halte den Donauturm aus der Ferne zwischen Daumen und Zeigefinger. Passt er ganz dazwischen?', 'Tower between two fingers', 'From a distance, hold the Danube Tower between your thumb and index finger. Does all of it fit?'),
  ('start-vienna-28', 'explore', 'vienna', 'Volkstheater', 10, 'Premiere', 'Fotografier das Volkstheater von außen. Zeig im Selfie, wie du dich nach deiner ersten Premiere fühlst.', 'Opening night', 'Photograph the Volkstheater from outside. Show in your selfie how you feel after your first opening night.'),
  ('start-vienna-29', 'explore', 'vienna', 'Alte Donau', 20, 'Das andere Ufer', 'Spazier zehn Minuten auf einem öffentlichen Weg an der Alten Donau. Fotografier das andere Ufer an der Stelle mit der besten Aussicht.', 'The other bank', 'Walk along a public path by the Old Danube for ten minutes. Photograph the other bank from the spot with the best view.'),
  ('start-vienna-30', 'social_light', 'vienna', 'Esterházypark', 10, 'Von unten nach oben', 'Schätzt zu zweit, wie viele Stockwerke das Haus des Meeres hat. Fotografier den Turm vom Park aus zum Nachzählen.', 'From bottom to top', 'Two of you guess how many floors the Haus des Meeres has. Photograph the tower from the park so you can count.'),
  ('start-vienna-31', 'explore', 'vienna', 'Gasometer', 10, 'Zwei Gasometer', 'Such an der Guglgasse eine Stelle, von der aus du zwei Gasometer siehst. Fotografier sie zusammen.', 'Two gasometers', 'On Guglgasse, find a spot where you can see two gasometers. Photograph them together.'),
  ('start-vienna-32', 'explore', 'vienna', 'Donauinsel, Reichsbrücke', 5, 'Unter der Brücke', 'Fotografier vom Inselweg aus die Unterseite der Reichsbrücke. Lass die Linien in einem Punkt zusammenlaufen.', 'Under the bridge', 'From the path on the island, photograph the underside of the Reichsbrücke. Let the lines meet in one point.'),
  ('start-vienna-33', 'explore', 'vienna', 'Schottentor', 10, 'Dein Linienplan', 'Denk dir am Schottentor eine neue Bim-Linie aus. Fotografier das Gebäude, vor dem sie starten soll.', 'Your tram map', 'Make up a new tram line at Schottentor. Photograph the building where it should start.'),
  ('start-vienna-34', 'explore', 'vienna', 'Graben bis Kohlmarkt', 15, 'Am Boden', 'Geh von der Pestsäule bis zum Kohlmarkt. Fotografier unterwegs ein Muster im Pflaster.', 'On the ground', 'Walk from the Plague Column to Kohlmarkt. Photograph a pattern in the paving on the way.'),
  ('start-vienna-35', 'social_light', 'vienna', 'Jesuitenwiese, Prater', 10, 'Eine Runde im Prater', 'Spiel mit jemandem auf der Jesuitenwiese drei Runden Schere, Stein, Papier. Zeig im Foto deine Hand beim letzten Wurf.', 'A round in the Prater', 'Play three rounds of rock, paper, scissors with someone on the Jesuitenwiese. Show your hand from the last round.'),
  ('start-vienna-36', 'explore', 'vienna', 'Staatsoper', 10, 'Bogen hinter Bogen', 'Fotografier die Bögen vor der Staatsoper von der Seite, sodass du mehrere hintereinander siehst.', 'Arch behind arch', 'Photograph the arches in front of the State Opera from the side so that you can see several in a row.'),
  ('start-vienna-37', 'explore', 'vienna', 'Donau City', 10, 'Wien in Streifen', 'Such einen Ausschnitt der Skyline, in dem sich Glas und Himmel wie Streifen abwechseln.', 'Vienna in stripes', 'Find a part of the skyline where glass and sky alternate like stripes.'),
  ('start-vienna-38', 'explore', 'vienna', 'Heldenplatz', 5, 'Zwei Pferde, ein Rennen', 'Such die beiden Reiterdenkmäler. Fotografier deinen Favoriten und mach im Selfie das Zielfoto nach.', 'Two horses, one race', 'Find the two equestrian statues. Photograph your favourite and act out the photo finish in your selfie.'),
  ('start-vienna-39', 'explore', 'vienna', 'Türkenschanzpark', 15, 'Der flachere Weg', 'Nimm an zwei Weggabelungen im Türkenschanzpark den flacheren Weg. Fotografier, wohin du so kommst.', 'The flatter way', 'At two forks in Türkenschanzpark, take the flatter path. Photograph where it leads you.'),
  ('start-vienna-40', 'social_light', 'vienna', 'Museumsplatz', 15, 'Zwei Seiten der Stadt', 'Schaut zu zweit in entgegengesetzte Richtungen. Beschreibt euch den Blick und fotografiert dann die spannendere Seite.', 'Two sides of the city', 'Two of you look in opposite directions. Describe your view to each other, then photograph the more interesting side.'),
  ('start-vienna-41', 'explore', 'vienna', 'Brunnenmarkt', 10, 'Unter zwei Dächern', 'Such in der Brunnengasse zwei Marktstände, die unterschiedlich gebaut sind. Fotografier ihre Dächer zusammen.', 'Under two roofs', 'Find two market stalls on Brunnengasse that are built differently. Photograph their roofs together.'),
  ('start-vienna-42', 'explore', 'vienna', 'Judenplatz', 5, 'Ein leerer Platz', 'Fotografier eine Ecke des Judenplatzes von gegenüber. Lass so viel freies Pflaster wie möglich im Bild.', 'An empty square', 'Photograph a corner of Judenplatz from the opposite side. Leave as much empty paving in the picture as you can.'),
  ('start-vienna-43', 'explore', 'vienna', 'KunstHausWien', 10, 'Schwarz und Weiß', 'Such am KunstHausWien ein Muster in Schwarz und Weiß. Fotografier es so, dass am Bildrand eine andere Farbe auftaucht.', 'Black and white', 'Find a black and white pattern on the KunstHausWien. Photograph it so that another colour shows up at the edge.'),
  ('start-vienna-44', 'explore', 'vienna', 'Zollamtssteg bis Urania', 20, 'Dem Wienfluss nach', 'Geh vom Zollamtssteg Richtung Urania. Fotografier von einem öffentlichen Weg aus die Stelle, wo Wienfluss und Donaukanal zusammentreffen.', 'Follow the Wien River', 'Walk from the Zollamtssteg towards Urania. From a public path, photograph the spot where the Wien River meets the Danube Canal.'),
  ('start-vienna-45', 'social_light', 'vienna', 'Rochusmarkt', 10, 'Am Rochusmarkt', 'Such dir mit jemandem am Rochusmarkt den Stand mit dem besten Duft aus. Fotografier nur die Auslage.', 'At Rochusmarkt', 'With someone else, pick the stall at Rochusmarkt that smells best. Photograph only the goods on display.'),
  ('start-graz-01', 'explore', 'graz', 'Hauptplatz', 10, 'Die vier Flüsse', 'Such am Hauptplatz die vier Figuren am Erzherzog-Johann-Brunnen. Fotografier die, die für dich am besten zur Mur passt.', 'The four rivers', 'Find the four figures on the Archduke Johann Fountain on Hauptplatz. Photograph the one that suits the Mur best.'),
  ('start-graz-02', 'explore', 'graz', 'Oper Graz', 5, 'Durchs Lichtschwert', 'Fotografier die Oper durch eine Lücke in der Stahlfigur vor dem Haus.', 'Through the lightsaber', 'Photograph the opera house through a gap in the steel sculpture in front of it.'),
  ('start-graz-03', 'explore', 'graz', 'Hilmteich', 15, 'Die andere Seite', 'Geh ein Stück um den Hilmteich, bis du das Schlössl auf der anderen Seite siehst. Fotografier es übers Wasser.', 'The other side', 'Walk around the Hilmteich until you see the little castle on the other side. Photograph it across the water.'),
  ('start-graz-04', 'explore', 'graz', 'Glockenspielplatz', 10, 'Wenn die Türen aufgehen', 'Fotografier die kleinen Türen am Glockenspiel. Zeig im Selfie, wie du dort oben tanzen würdest.', 'When the doors open', 'Photograph the small doors of the Glockenspiel. Show in your selfie how you would dance up there.'),
  ('start-graz-05', 'social_light', 'graz', 'Lendplatz', 10, 'Über den Lendplatz', 'Lass jemanden auf dem Lendplatz mit geschlossenen Augen eine Richtung wählen. Fotografier vom selben Platz aus das erste Haus in dieser Richtung.', 'Across Lendplatz', 'Ask someone on Lendplatz to pick a direction with their eyes closed. From the square, photograph the first building that way.'),
  ('start-graz-06', 'explore', 'graz', 'Landeszeughaus', 10, 'Am Eingang', 'Such die Figuren am Eingang zum Zeughaus. Fotografier eine davon mit dem Eingang im Bild.', 'At the entrance', 'Find the figures at the entrance to the armoury. Photograph one of them with the entrance in the picture.'),
  ('start-graz-07', 'explore', 'graz', 'Schlossbergplatz', 5, 'Die Treppe im Fels', 'Fotografier den Schlossbergsteig von unten. Wie viele Kurven passen auf ein Foto?', 'Stairs in the rock', 'Photograph the Schlossberg steps from below. How many bends fit in one photo?'),
  ('start-graz-08', 'explore', 'graz', 'Sporgasse', 15, 'Einmal bergauf', 'Geh die Sporgasse bis zum Karmeliterplatz hinauf. Fotografier von oben den Weg zurück in die Altstadt.', 'Uphill once', 'Walk up Sporgasse to Karmeliterplatz. From the top, photograph the way back into the old town.'),
  ('start-graz-09', 'explore', 'graz', 'Kaiser-Josef-Platz', 5, 'Die Oper vom Markt aus', 'Fotografier die Oper vom Kaiser-Josef-Platz aus so, dass die Dächer der Marktstände den unteren Bildrand füllen.', 'The opera from the market', 'From Kaiser-Josef-Platz, photograph the opera house so that the roofs of the market stalls fill the bottom of the picture.'),
  ('start-graz-10', 'social_light', 'graz', 'Stadtparkbrunnen', 10, 'Wer sitzt wo?', 'Sucht euch zu zweit je einen Platz rund um den Brunnen. Fotografier den Brunnen vom Platz der anderen Person aus.', 'Who sits where?', 'Two of you each find a seat around the fountain. Photograph the fountain from the other person''s seat.'),
  ('start-graz-11', 'explore', 'graz', 'Freiheitsplatz', 10, 'Vor dem Theater', 'Such am Freiheitsplatz das Schauspielhaus. Fotografier den Haupteingang vom anderen Ende des Platzes aus.', 'In front of the theatre', 'Find the Schauspielhaus on Freiheitsplatz. Photograph the main entrance from the far end of the square.'),
  ('start-graz-12', 'explore', 'graz', 'Hauptbrücke, Westufer', 10, 'Zwischen den Dächern', 'Such am Ufer bei der Hauptbrücke den Uhrturm über den Dächern. Fotografier ihn von dort.', 'Between the roofs', 'From the bank near the Hauptbrücke, find the clock tower above the roofs. Photograph it from there.'),
  ('start-graz-13', 'explore', 'graz', 'Augarten', 15, 'Zum Wasser', 'Geh vom Park in Richtung Augartenbucht. Fotografier die Mur von der Stelle am Weg, an der du sie zuerst siehst.', 'To the water', 'Walk from the park towards the Augarten bay. Photograph the Mur from the point on the path where you first see it.'),
  ('start-graz-14', 'explore', 'graz', 'Mariahilferplatz', 10, 'Zwei Türme', 'Fotografier die beiden Türme der Mariahilferkirche. Mach ihre Form im Selfie mit zwei Fingern nach.', 'Two towers', 'Photograph the two towers of Mariahilferkirche. Copy their shape with two fingers in your selfie.'),
  ('start-graz-15', 'social_light', 'graz', 'Franziskanerplatz', 10, 'Bei dir ums Eck', 'Frag jemanden, der Graz noch nie gesehen hat, wie die Stadt wohl aussieht. Fotografier am Franziskanerplatz, was dazu passt.', 'Round your corner', 'Ask someone who has never been to Graz what the city probably looks like. Photograph something on Franziskanerplatz that fits.'),
  ('start-graz-16', 'explore', 'graz', 'Sackstraße', 10, 'Am Fuß des Bergs', 'Such an der Sackstraße die Talstation der Schlossbergbahn. Fotografier den Eingang vom Gehsteig aus.', 'At the foot of the hill', 'Find the lower station of the Schlossbergbahn on Sackstraße. Photograph the entrance from the pavement.'),
  ('start-graz-17', 'explore', 'graz', 'Hauptbahnhof', 5, 'Ein Dach wie ein Ring', 'Fotografier am Bahnhofsvorplatz ein Stück Himmel durch die Öffnung im großen Dach.', 'A roof like a ring', 'In front of the main station, photograph a piece of sky through the opening in the big roof.'),
  ('start-graz-18', 'explore', 'graz', 'Leechwald, Hilmteich', 15, 'Ab in den Wald', 'Geh tagsüber fünf Minuten auf dem breiten Waldweg beim Hilmteich. Fotografier die Stelle, an der die Stadt für dich aufhört.', 'Into the woods', 'During the day, walk along the wide forest path by the Hilmteich for five minutes. Photograph the spot where the city ends for you.'),
  ('start-graz-19', 'explore', 'graz', 'Stadthalle', 5, 'Eine Bühne im Freien', 'Such vor der Stadthalle eine Ecke, die als Bühne für deine Lieblingsband taugt. Fotografier sie vom Platz aus.', 'An outdoor stage', 'In front of the Stadthalle, find a corner that would make a stage for your favourite band. Photograph it from the square.'),
  ('start-graz-20', 'social_light', 'graz', 'Mehlplatz', 10, 'Ein Abend in Graz', 'Lass jemanden zwischen einem ruhigen und einem lebhaften Abend wählen. Fotografier am Mehlplatz eine Ecke, die dazu passt.', 'A night out in Graz', 'Let someone choose between a quiet and a lively evening. Photograph a corner of Mehlplatz that fits.'),
  ('start-graz-21', 'explore', 'graz', 'Grazer Dom', 10, 'Das Landplagenbild', 'Such außen am Dom das Landplagenbild. Fotografier es vom Weg aus mit einem Stück der Kirchenwand.', 'The plague painting', 'Find the Landplagenbild on the outside of the cathedral. Photograph it from the path with part of the church wall.'),
  ('start-graz-22', 'explore', 'graz', 'Mausoleum', 5, 'Rund und eckig', 'Fotografier vom Platz beim Mausoleum eine runde Kuppel direkt neben einer geraden Dachkante.', 'Round and square', 'From the square by the Mausoleum, photograph a round dome right next to a straight roof edge.'),
  ('start-graz-23', 'explore', 'graz', 'Herrengasse', 15, 'Am Rand der Herrengasse', 'Spazier am Gehsteig Richtung Jakominiplatz. Fotografier unterwegs ein altes Ladenschild, das dir bisher entgangen ist.', 'Along Herrengasse', 'Walk along the pavement towards Jakominiplatz. Photograph an old shop sign you had never noticed.'),
  ('start-graz-24', 'explore', 'graz', 'Geidorfplatz', 10, 'Deine Postkarte aus Geidorf', 'Such am Geidorfplatz ein Motiv für eine Postkarte. Lass auf einer Seite Platz für einen Gruß.', 'Your postcard from Geidorf', 'Find a view for a postcard on Geidorfplatz. Leave room for a greeting on one side.'),
  ('start-graz-25', 'social_light', 'graz', 'Universitätsplatz', 10, 'Vor der ersten Vorlesung', 'Frag jemanden aus deinem Kurs, was am Hauptgebäude der Uni Graz zuerst auffällt. Fotografier die Stelle vom Universitätsplatz aus.', 'Before the first lecture', 'Ask someone from your course what they notice first about the main building of Uni Graz. Photograph it from Universitätsplatz.'),
  ('start-graz-26', 'explore', 'graz', 'Stiegenkirche', 10, 'Versteckte Stiege', 'Such an der Sporgasse den Eingang zur Stiegenkirche. Fotografier ihn so, dass man den Weg dorthin erkennt.', 'Hidden stairs', 'Find the entrance to the Stiegenkirche on Sporgasse. Photograph it so that you can see how to get there.'),
  ('start-graz-27', 'explore', 'graz', 'Kunsthaus', 5, 'Die blaue Kurve', 'Fotografier die blaue Fassade am Südtiroler Platz so, dass ihre Kurve das Foto in zwei Hälften teilt.', 'The blue curve', 'Photograph the blue facade on Südtiroler Platz so that its curve splits the picture in two.'),
  ('start-graz-28', 'explore', 'graz', 'Augartenbrücke', 20, 'Von Brücke zu Brücke', 'Geh am Ufer von der Augartenbrücke zur Tegetthoffbrücke. Fotografier die zweite Brücke, sobald du sie ganz siehst.', 'From bridge to bridge', 'Walk along the river from Augartenbrücke to Tegetthoffbrücke. Photograph the second bridge as soon as you can see all of it.'),
  ('start-graz-29', 'explore', 'graz', 'Färberplatz', 10, 'Dein Farbmuster', 'Such am Färberplatz eine Farbe, die du auch trägst. Fotografier ein Stück deiner Kleidung neben dem passenden Hintergrund.', 'Your colour swatch', 'Find a colour on Färberplatz that you are wearing too. Photograph a bit of your clothes next to the matching background.'),
  ('start-graz-30', 'social_light', 'graz', 'Volksgarten', 10, 'Eine Runde zu zweit', 'Lass deine Begleitung an der ersten Weggabelung im Volksgarten entscheiden, wo es langgeht. Fotografier die Aussicht am nächsten Abzweig.', 'A walk for two', 'At the first fork in the Volksgarten, let the person with you decide where to go. Photograph the view at the next turn.'),
  ('start-graz-31', 'explore', 'graz', 'Forum Stadtpark', 10, 'Das Forum', 'Such das Forum Stadtpark. Fotografier das Gebäude vom Parkweg aus mit einem Baum im Vordergrund.', 'The Forum', 'Find the Forum Stadtpark. Photograph the building from the park path with a tree in the foreground.'),
  ('start-graz-32', 'explore', 'graz', 'Keplerbrücke', 10, 'Gegen die Strömung', 'Schau vom Ufer bei der Keplerbrücke flussaufwärts. Fotografier eine Stelle, an der du siehst, wie schnell die Mur fließt.', 'Against the current', 'From the bank by the Keplerbrücke, look upstream. Photograph a spot where you can see how fast the Mur flows.'),
  ('start-graz-33', 'explore', 'graz', 'Glockenturm', 15, 'Vom Uhrturm zur Glocke', 'Geh vom Uhrturm zum Glockenturm. Fotografier das Dach des Glockenturms vom Weg aus.', 'From clock to bell', 'Walk from the clock tower to the bell tower. Photograph the roof of the bell tower from the path.'),
  ('start-graz-34', 'explore', 'graz', 'Jakominiplatz', 5, 'Unter den Leitungen', 'Such vom Gehsteig am Jakominiplatz aus eine Bim. Fotografier nur ihren oberen Rand vor den Oberleitungen.', 'Under the wires', 'From the pavement on Jakominiplatz, find a tram. Photograph only its top edge against the overhead wires.'),
  ('start-graz-35', 'social_light', 'graz', 'Bischofplatz', 10, 'Ein Platz zum Zeichnen', 'Bitt jemanden, dir eine Form zu nennen. Fotografier sie an einem Haus am Bischofplatz.', 'A square for drawing', 'Ask someone to name a shape. Photograph it on a building on Bischofplatz.'),
  ('start-graz-36', 'explore', 'graz', 'Herz-Jesu-Kirche', 10, 'Rote Ziegel', 'Such an der Herz-Jesu-Kirche einen Bogen aus Ziegeln. Fotografier ihn vom Gehweg aus.', 'Red bricks', 'Find a brick arch on the Herz-Jesu-Kirche. Photograph it from the pavement.'),
  ('start-graz-37', 'explore', 'graz', 'Basilika Mariatrost', 5, 'Ganz unten', 'Fotografier die Basilika Mariatrost vom Fuß der Stiege aus. Lass die Stufen am unteren Bildrand anfangen.', 'All the way down', 'Photograph the Mariatrost Basilica from the foot of the stairs. Let the steps start at the bottom edge of the picture.'),
  ('start-graz-38', 'explore', 'graz', 'Murgasse', 15, 'Über die Mur', 'Geh von der Murgasse über die Hauptbrücke. Fotografier vom anderen Ufer aus den Turm der Franziskanerkirche.', 'Across the Mur', 'Walk from Murgasse over the Hauptbrücke. From the other bank, photograph the tower of the Franciscan church.'),
  ('start-graz-39', 'explore', 'graz', 'Karmeliterplatz', 5, 'Wetterbericht', 'Fotografier den Himmel über dem Schlossberg vom Karmeliterplatz aus. Spiel im Selfie die Wettervorhersage für morgen.', 'Weather report', 'From Karmeliterplatz, photograph the sky above the Schlossberg. Act out tomorrow''s forecast in your selfie.'),
  ('start-graz-40', 'social_light', 'graz', 'Sonnenfelsplatz', 10, 'Welcher Weg zur Uni?', 'Frag jemanden aus deinem Kurs nach dem Weg zum Sonnenfelsplatz. Fotografier vom Gehsteig aus die letzte Straße auf diesem Weg.', 'Which way to uni?', 'Ask someone from your course how they get to Sonnenfelsplatz. From the pavement, photograph the last street on their way.'),
  ('start-graz-41', 'explore', 'graz', 'Burgtor', 10, 'Das Tor zur Stadt', 'Such das Burgtor vom Stadtpark aus. Fotografier den Durchgang von der Parkseite.', 'The gate to the city', 'Find the Burgtor from the Stadtpark. Photograph the passage from the park side.'),
  ('start-graz-42', 'explore', 'graz', 'Murinsel', 10, 'Die Insel von außen', 'Such am Ufer eine Stelle, von der aus die Murinsel wie ein Boot aussieht. Fotografier sie mit Wasser im Vordergrund.', 'The island from outside', 'Find a spot on the bank where the Murinsel looks like a boat. Photograph it with water in the foreground.'),
  ('start-graz-43', 'explore', 'graz', 'Griesplatz', 15, 'Ein Stück Gries', 'Geh vom Griesplatz in die Griesgasse. Fotografier den ersten Buchstaben, den du auch in deinem Namen hast.', 'A bit of Gries', 'Walk from Griesplatz into Griesgasse. Photograph the first letter that is also in your name.'),
  ('start-graz-44', 'explore', 'graz', 'Tummelplatz', 10, 'Ein Foto für den Vorspann', 'Überleg dir, wo am Tummelplatz ein Krimi anfangen könnte. Fotografier die Stelle so, dass keine Menschen im Bild sind.', 'A shot for the opening credits', 'Decide where a crime film could start on Tummelplatz. Photograph the spot without any people in it.'),
  ('start-graz-45', 'social_light', 'graz', 'Landhaus', 10, 'Woran erkennst du Graz?', 'Schaut euch zu zweit das Landhaus von der Herrengasse aus an. Fotografier die Stelle an der Fassade, die deiner Begleitung zuerst auffällt.', 'How do you know it is Graz?', 'Two of you look at the Landhaus from Herrengasse. Photograph the part of the facade the other person notices first.'),
  ('start-any-03', 'explore', null, null, 10, 'Hinhören', 'Mach eine kleine Runde und achte auf die Geräusche um dich herum. Fotografier, was am besten klang.', 'Listen', 'Take a short walk and pay attention to the sounds around you. Photograph what sounded best.'),
  ('start-any-04', 'explore', null, null, 10, 'Einer Farbe folgen', 'Nimm dir eine Farbe vor und such sie auf deinem Weg dreimal. Fotografier das dritte Ding in dieser Farbe.', 'Follow a colour', 'Pick a colour and find it three times on your way. Photograph the third thing in that colour.'),
  ('start-any-06', 'explore', null, null, 10, 'Einmal im Kreis', 'Geh einmal um eine kleine Grünfläche. Fotografier die Stelle, an der du bei der nächsten Runde stehen bleiben würdest.', 'Once around', 'Walk around a small green space once. Photograph the spot where you would stop on the next lap.'),
  ('start-any-07', 'explore', null, null, 5, 'Schlagzeug', 'Klopf mit den Fingern einen kurzen Rhythmus auf drei verschiedene Flächen. Zeig dein Schlagzeug.', 'Drum kit', 'Tap a short rhythm on three different surfaces with your fingers. Show your drum kit.'),
  ('start-any-09', 'explore', null, null, 5, 'Seitenwechsel', 'Schreib ein kurzes Wort in Spiegelschrift. Zeig das Ergebnis so, wie es auf dem Papier steht.', 'Mirror image', 'Write a short word in mirror writing. Show it the way it looks on the paper.'),
  ('start-any-11', 'explore', null, null, 10, 'Hundert Schritte', 'Geh hundert Schritte, ohne aufs Handy zu schauen. Fotografier am Ziel etwas, das auf eine Urlaubskarte passen würde.', 'A hundred steps', 'Walk a hundred steps without looking at your phone. Where you stop, photograph something that belongs on a holiday postcard.'),
  ('start-any-12', 'explore', null, null, 10, 'Umweg zum Baum', 'Mach heute auf deinem Weg einen kleinen Umweg zu einem Baum. Fotografier seine Rinde wie eine Landschaft.', 'Detour to a tree', 'Take a small detour to a tree today. Photograph its bark like a landscape.'),
  ('start-any-14', 'explore', null, null, 10, 'Unter den Schuhen', 'Probier auf einem Spaziergang aus, wie sich verschiedene Böden anfühlen. Zeig den Boden, auf dem du am liebsten gehst.', 'Under your shoes', 'On a walk, find out how different kinds of ground feel. Show the one you like walking on most.'),
  ('start-any-16', 'explore', null, null, 15, 'Hin und zurück', 'Geh fünf Minuten in eine Richtung und denselben Weg zurück. Zeig etwas, das dir erst auf dem Rückweg aufgefallen ist.', 'There and back', 'Walk five minutes in one direction and take the same way back. Show something you only noticed on the way back.'),
  ('start-any-17', 'explore', null, null, 5, 'Ein Buchstabe', 'Forme mit den Fingern einer Hand einen Buchstaben. Fotografier ihn und probier im Selfie einen zweiten.', 'One letter', 'Make a letter with the fingers of one hand. Photograph it and try a second one in your selfie.'),
  ('start-any-19', 'explore', null, null, 10, 'Um die Kurve', 'Folge einem Fußweg bis zur nächsten Kurve. Fotografier den Weg so, dass man sein Ende nicht sieht.', 'Round the bend', 'Follow a footpath to the next bend. Photograph the path so that you cannot see where it ends.'),
  ('start-any-20', 'explore', null, null, 5, 'Eigener Handschlag', 'Denk dir einen Handschlag mit zwei Bewegungen aus. Zeig die erste im Foto und die zweite im Selfie.', 'Your own handshake', 'Make up a handshake with two moves. Show the first one in the photo and the second one in the selfie.'),
  ('start-any-21', 'explore', null, null, 3, 'Ein Gesicht', 'Such an einem Gegenstand zwei Augen und einen Mund. Fotografier das Gesicht.', 'A face', 'Find two eyes and a mouth on an object. Photograph the face.'),
  ('start-any-23', 'explore', null, null, 5, 'Deine Ärmelfarbe', 'Such etwas in der Farbe deines Ärmels. Fotografier beides direkt nebeneinander.', 'Your sleeve colour', 'Find something in the colour of your sleeve. Photograph both right next to each other.'),
  ('start-any-24', 'explore', null, null, 3, 'Aus der Tasche', 'Leg dein Handy in deine offene Tasche und mach ein Foto nach oben. Lass den Rand der Tasche im Bild.', 'Out of the bag', 'Put your phone in your open bag and take a photo looking up. Keep the edge of the bag in the picture.'),
  ('start-any-25', 'explore', null, null, 5, 'Zu groß', 'Halt etwas Kleines so nah an die Kamera, dass es im Foto größer aussieht als ein Stuhl.', 'Too big', 'Hold something small so close to the camera that it looks bigger than a chair.'),
  ('start-any-27', 'explore', null, null, 5, 'Himmel mit Ecken', 'Such zwischen den Häusern ein Stück Himmel, das wie ein Dreieck aussieht. Fotografier es von unten.', 'Sky with corners', 'Find a piece of sky between the buildings that looks like a triangle. Photograph it from below.'),
  ('start-any-28', 'explore', null, null, 5, 'Eine Linie weiter', 'Such eine Linie in deiner Nähe. Verlängere sie auf dem Foto mit deinem Finger.', 'Extend the line', 'Find a line near you. Make it longer in the photo with your finger.'),
  ('start-any-30', 'explore', null, null, 5, 'Kurz davor', 'Such etwas, das ein lautes Geräusch macht. Fotografier es kurz bevor du es benutzt.', 'Just before', 'Find something that makes a loud noise. Photograph it just before you use it.'),
  ('start-any-31', 'explore', null, null, 5, 'In einer Reihe', 'Such drei gleiche Formen nebeneinander. Lass auf dem Foto noch Platz für eine vierte.', 'In a row', 'Find three identical shapes side by side. Leave room for a fourth in the photo.'),
  ('start-any-32', 'explore', null, null, 5, 'Abgegriffen', 'Such einen Griff, der vom Anfassen ganz glatt geworden ist. Fotografier die Stelle von ganz nah.', 'Worn smooth', 'Find a handle that has gone smooth from being touched so often. Photograph it from very close up.'),
  ('start-any-33', 'explore', null, null, 3, 'Von hinten', 'Dreh etwas um, das du immer nur von vorne siehst. Fotografier die Rückseite ohne Aufkleber mit persönlichen Daten.', 'From behind', 'Turn over something you only ever see from the front. Photograph the back without any stickers that show personal details.'),
  ('start-any-35', 'explore', null, null, 5, 'Alt und neu', 'Fotografier deinen ältesten und deinen neuesten Alltagsgegenstand nebeneinander.', 'Old and new', 'Photograph your oldest and your newest everyday object side by side.'),
  ('start-any-36', 'explore', null, null, 3, 'Fast leer', 'Fotografier ein kleines Ding ganz in der Ecke des Bildes. Lass den Rest der Fläche leer.', 'Almost empty', 'Photograph something small right in the corner of the picture. Leave the rest empty.'),
  ('start-any-37', 'explore', null, null, 10, 'Wenn alle weg sind', 'Such draußen einen leeren Platz, an dem sonst viel los ist. Fotografier die Spuren, die andere hinterlassen haben.', 'When everyone has left', 'Find an empty place outside that is usually busy. Photograph the traces people left behind.'),
  ('start-any-38', 'explore', null, null, 5, 'Rau und glatt', 'Such eine Stelle, an der eine raue und eine glatte Fläche aufeinandertreffen. Fotografier den Übergang.', 'Rough and smooth', 'Find a spot where a rough and a smooth surface meet. Photograph the edge between them.'),
  ('start-any-39', 'explore', null, null, 5, 'Kleingedruckt', 'Such auf einer Verpackung ein winziges Warnzeichen. Mach es auf dem Foto so groß wie möglich.', 'Small print', 'Find a tiny warning symbol on some packaging. Make it as big as you can in the photo.'),
  ('start-any-40', 'explore', null, null, 5, 'Nur der Schatten', 'Such draußen einen Schatten, an dem man sofort erkennt, wozu er gehört. Zeig nur den Schatten.', 'Just the shadow', 'Outside, find a shadow you can recognise straight away. Show only the shadow.'),
  ('start-any-42', 'explore', null, null, 5, 'Darf mit', 'Pack deine Tasche neu. Zeig das eine Ding, das du immer mitnimmst und fast nie brauchst.', 'This one comes too', 'Repack your bag. Show the one thing you always take and almost never need.'),
  ('start-any-44', 'explore', null, null, 5, 'Eine neue Vokabel', 'Lern den Namen eines Gegenstands in einer anderen Sprache. Zeig das Ding mit seinem neuen Namensschild.', 'A new word', 'Learn what an object is called in another language. Show it with its new name tag.'),
  ('start-any-47', 'explore', null, null, 5, 'Der erste Schritt', 'Fang für zwei Minuten mit etwas an, das du vor dir herschiebst. Fotografier, was du dafür brauchst.', 'The first step', 'Spend two minutes starting something you have been putting off. Photograph what you need for it.'),
  ('start-any-50', 'explore', null, null, 5, 'Lesezeichen', 'Lies eine Seite in einem Buch und leg etwas Ungewöhnliches als Lesezeichen ein. Fotografier, was herausschaut.', 'Bookmark', 'Read a page of a book and use something unusual as a bookmark. Photograph the bit that sticks out.'),
  ('start-any-55', 'explore', null, null, 5, 'Dein Ohrwurm', 'Summ die Melodie, die du gerade im Kopf hast. Zeichne auf, wie sie hoch und runter geht, und zeig die Linie.', 'Stuck in your head', 'Hum the tune that is in your head. Draw how it goes up and down and show the line.'),
  ('start-any-57', 'explore', null, null, 10, 'Ohne Worte', 'Zeichne in drei kleinen Bildern, was du zuletzt gelernt hast. Fotografier die Bilder ohne Text.', 'Without words', 'Draw the last thing you learned in three small pictures. Photograph them without any text.'),
  ('start-any-59', 'explore', null, null, 5, 'Vor dem Lernen', 'Bereite dich wie immer aufs Lernen vor. Fotografier die eine Sache, die dabei jedes Mal am selben Platz liegt.', 'Before studying', 'Get ready to study the way you always do. Photograph the one thing that is in the same place every time.'),
  ('start-any-62', 'explore', null, null, 5, 'Die andere Hand', 'Zeichne dich mit der Hand, mit der du sonst kaum schreibst. Fotografier die Zeichnung.', 'The other hand', 'Draw yourself with the hand you hardly ever write with. Photograph the drawing.'),
  ('start-any-64', 'explore', null, null, 5, 'Song zum Raten', 'Leg mit ein paar Dingen einen Songtitel nach. Zeig das Bild ohne Text.', 'Guess the song', 'Lay out a song title using a few objects. Show the picture without any text.'),
  ('start-any-66', 'explore', null, null, 5, 'Neues Fach', 'Erfinde einen Kurs, den du gern besuchen würdest. Zeichne und fotografier die Titelseite für dein Heft.', 'New subject', 'Make up a course you would like to take. Draw the cover of your notebook for it and take a photo.'),
  ('start-any-68', 'explore', null, null, 5, 'In einem Strich', 'Zeichne etwas vor dir, ohne den Stift abzusetzen. Zeig Zeichnung und Original zusammen.', 'In one line', 'Draw something in front of you without lifting the pen. Show the drawing and the original together.'),
  ('start-any-70', 'explore', null, null, 5, 'Dein Maß', 'Miss mit dem Daumen, wie lang dein Stift ist. Fotografier ihn neben deinem Daumen.', 'Your own ruler', 'Measure your pen with your thumb. Photograph it next to your thumb.'),
  ('start-any-72', 'explore', null, null, 5, 'Eure Flagge', 'Entwirf eine Flagge für deinen Freundeskreis. Zeig deine Zeichnung mit einem Symbol und zwei Farben.', 'Your flag', 'Design a flag for your group of friends. Show your drawing with one symbol and two colours.'),
  ('start-any-74', 'explore', null, null, 5, 'Das letzte Wort', 'Schreib einen kurzen Satz und ersetze das letzte Wort durch einen Gegenstand. Mach ein Foto von beidem.', 'The last word', 'Write a short sentence and replace the last word with an object. Take a photo of both.'),
  ('start-any-76', 'explore', null, null, 5, 'Neue Erfindung', 'Kombiniere zwei Dinge zu einer Erfindung, die dir Arbeit abnehmen könnte. Zeig, wie du sie benutzen würdest.', 'New invention', 'Combine two things into an invention that could save you work. Show how you would use it.'),
  ('start-any-78', 'explore', null, null, 5, 'Dein Emoji', 'Bau dein liebstes Emoji aus Dingen nach, die du gerade zur Hand hast. Fotografier das Ergebnis.', 'Your emoji', 'Rebuild your favourite emoji with things you have at hand. Photograph the result.'),
  ('start-any-79', 'explore', null, null, 5, 'Auf der Titelseite', 'Schreib eine Schlagzeile über das Beste, was dir diese Woche passiert ist. Fotografier sie ohne Namen.', 'On the front page', 'Write a headline about the best thing that happened to you this week. Photograph it without any names.'),
  ('start-any-81', 'social_light', null, null, 5, 'Unser Lied', 'Schick jemandem einen Song, den ihr früher oft gehört habt. Fotografier etwas, das dich an die Zeit erinnert.', 'Our song', 'Send someone a song you used to listen to together. Photograph something that reminds you of that time.'),
  ('start-any-85', 'social_light', null, null, 5, 'Ein gemeinsamer Plan', 'Schlag jemandem etwas vor, das ihr schon lange zusammen machen wollt. Zeig euren Plan als Skizze.', 'A plan together', 'Suggest something to someone that you have both wanted to do for a long time. Show your plan as a sketch.'),
  ('start-any-87', 'social_light', null, null, 5, 'Für den Lernabend', 'Schick jemandem einen Tipp, der dir beim Lernen hilft. Zeig an deinem Lernplatz, wie du ihn selbst nutzt.', 'For study night', 'Send someone a tip that helps you study. Show how you use it yourself where you study.'),
  ('start-any-89', 'social_light', null, null, 5, 'Das passt zu dir', 'Such eine Farbe, die dich an jemanden erinnert, und sag der Person warum. Fotografier etwas in dieser Farbe.', 'This suits you', 'Pick a colour that reminds you of someone and tell them why. Photograph something in that colour.'),
  ('start-any-90', 'social_light', null, null, 10, 'Post von hier', 'Zeichne für jemanden eine Postkarte von dem Ort, an dem du gerade bist. Zeig die Vorderseite.', 'Post from here', 'Draw someone a postcard of the place you are in right now. Show the front.'),
  ('start-any-91', 'social_light', null, null, 5, 'Ein Wort von dir', 'Welches Wort hast du von Freunden übernommen? Schreib es auf einen Zettel und mach ein Foto davon.', 'A word from you', 'Which word did you pick up from your friends? Write it on a piece of paper and take a photo.'),
  ('start-any-92', 'social_light', null, null, 5, 'Unser Zeichen', 'Denk dir mit jemandem ein geheimes Handzeichen aus. Zeig es mit deiner eigenen Hand.', 'Our sign', 'Make up a secret hand sign with someone. Show it with your own hand.'),
  ('start-any-94', 'social_light', null, null, 5, 'Zeichne weiter', 'Zeichne den Anfang eines Bildes und schick es jemandem zum Weiterzeichnen. Zeig hier deine Hälfte.', 'Keep drawing', 'Draw the start of a picture and send it to someone to finish. Show your half here.'),
  ('start-any-95', 'social_light', null, null, 5, 'Danke für damals', 'Bedank dich bei jemandem, der dir etwas beigebracht hat. Fotografier etwas, das du heute dadurch kannst.', 'Thanks for back then', 'Thank someone who taught you something. Photograph something you can do today because of it.'),
  ('start-any-96', 'social_light', null, null, 5, 'Eine neue Regel', 'Erfinde mit jemandem eine neue Regel für ein Spiel, das ihr beide kennt. Fotografier die Regel auf einem Zettel.', 'A new rule', 'With someone, make up a new rule for a game you both know. Write it down and photograph the note.'),
  ('start-any-97', 'social_light', null, null, 5, 'Der erste Tausch', 'Frag jemanden, was ihr für einen Tag tauschen könntet. Fotografier deinen Vorschlag.', 'The first swap', 'Ask someone what the two of you could swap for a day. Photograph your suggestion.'),
  ('start-any-98', 'social_light', null, null, 5, 'Ein Stück Heimat', 'Erzähl jemandem, was dir an deinem Heimatort fehlt. Zeig etwas in deiner Nähe, das dich daran erinnert.', 'A piece of home', 'Tell someone what you miss about your home town. Show something near you that reminds you of it.'),
  ('start-any-100', 'social_light', null, null, 5, 'Für die nächste Prüfung', 'Schreib jemandem, der bald eine Prüfung hat, eine kurze Karte. Fotografier sie ohne Namen.', 'For the next exam', 'Write a short card to someone who has an exam soon. Photograph it without any names.')
), added as (
  insert into public.quests (slug, tier, xp, city_id, place, duration_minutes)
  select v.slug, v.tier, t.default_xp, v.city_id, v.place, v.minutes
  from v join public.quest_tiers t on t.id = v.tier
  on conflict (slug) do nothing
  returning id, slug
)
insert into public.quest_translations (quest_id, language, title, description)
select added.id, l.language, l.title, l.description
from added join v on v.slug = added.slug
cross join lateral (values ('de', v.title_de, v.text_de), ('en', v.title_en, v.text_en)) l(language, title, description);
