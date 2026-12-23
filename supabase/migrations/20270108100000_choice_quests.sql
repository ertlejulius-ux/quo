-- New quests for the new app: at home, for the weekend, braver ones and ones with friends.
-- And tags for all quests: what they are about, whether they work at home, who has to be there.
with v (slug, tier, minutes, indoor, company, interests, title_de, text_de, title_en, text_en) as (values
  ('home-01', 'explore', 10, true, false, '{sport}'::text[], 'Drei Würfe', 'Wirf ein Paar zusammengerollte Socken dreimal in einen leeren Wäschekorb. Fotografier, wo der letzte Wurf gelandet ist.', 'Three throws', 'Throw a rolled-up pair of socks into an empty laundry basket three times. Photograph where the last one landed.'),
  ('home-02', 'explore', 10, true, false, '{music,sport}'::text[], 'Tanzpause', 'Tanz zu einem ganzen Lied. Fotografier deine Tanzfläche und mach im Selfie deine letzte Bewegung.', 'Dance break', 'Dance to one whole song. Photograph your dance floor and do your last move in the selfie.'),
  ('home-03', 'explore', 10, true, false, '{creative}'::text[], 'Papierflieger', 'Falte einen Papierflieger und lass ihn dreimal durchs Zimmer fliegen. Fotografier die letzte Landung.', 'Paper plane', 'Fold a paper plane and fly it across the room three times. Photograph the last landing.'),
  ('home-04', 'explore', 10, true, false, '{sport}'::text[], 'Tischfußball', 'Stell zwei Becher als Tor auf und schnipp eine Papierkugel durch. Fotografier das Tor aus Sicht der Kugel.', 'Table football', 'Set up two cups as a goal and flick a paper ball through. Photograph the goal from the ball''s point of view.'),
  ('home-05', 'explore', 10, true, false, '{creative}'::text[], 'Links gegen rechts', 'Zeichne mit beiden Händen gleichzeitig je einen Kreis und fotografier das Blatt.', 'Left against right', 'Draw a circle with each hand at the same time and photograph the page.'),
  ('home-06', 'explore', 10, true, false, '{creative}'::text[], 'Kugelbahn', 'Bau aus Dingen auf deinem Tisch eine Bahn für eine Papierkugel. Fotografier sie von oben.', 'Marble run', 'Build a track for a paper ball from things on your desk. Photograph it from above.'),
  ('home-07', 'explore', 10, true, false, '{art,creative}'::text[], 'Berge aus Stoff', 'Knüll eine Decke zusammen und fotografier sie von der Seite, bis sie wie ein Gebirge aussieht.', 'Blanket mountains', 'Crumple up a blanket and photograph it from the side until it looks like mountains.'),
  ('home-08', 'explore', 10, true, false, '{art}'::text[], 'Im Löffel', 'Fotografier deine Küche, wie sie sich in einem Löffel spiegelt.', 'In the spoon', 'Photograph your kitchen reflected in a spoon.'),
  ('home-09', 'explore', 10, true, false, '{art}'::text[], 'Durch die Röhre', 'Roll ein Blatt Papier zusammen und fotografier durch die Rolle deinen Lieblingsplatz.', 'Through the tube', 'Roll up a sheet of paper and photograph your favourite spot through it.'),
  ('home-10', 'explore', 10, true, false, '{free}'::text[], 'Ganz hinten', 'Schau in die hinterste Ecke einer Schublade und fotografier etwas, das du vergessen hattest.', 'Right at the back', 'Look in the far corner of a drawer and photograph something you had forgotten about.'),
  ('home-11', 'explore', 10, true, false, '{food}'::text[], 'Festessen', 'Deck den Tisch für deine nächste Mahlzeit so, als hättest du Geburtstag. Mach vor dem Essen ein Foto.', 'Feast', 'Set the table for your next meal as if it were your birthday. Take a photo before you eat.'),
  ('home-12', 'explore', 10, true, false, '{creative}'::text[], 'Zweite Runde', 'Bau aus einer leeren Verpackung etwas, das du brauchen kannst, und fotografier es.', 'Second round', 'Turn an empty package into something you can use and photograph it.'),
  ('home-13', 'explore', 10, true, false, '{free}'::text[], 'Tisch frei', 'Räum deinen Tisch ganz frei. Fotografier das Erste, was du wieder drauflegst.', 'Clear desk', 'Clear your desk completely. Photograph the first thing you put back on it.'),
  ('home-14', 'explore', 10, true, false, '{food}'::text[], 'Der letzte Rest', 'Koch dir etwas aus drei Zutaten, die wegmüssen, und fotografier den Teller.', 'Leftovers', 'Cook something from three ingredients that need using up and photograph the plate.'),
  ('home-15', 'explore', 10, true, false, '{free}'::text[], 'Leseecke', 'Bau dir einen Platz zum Lesen und lies fünf Seiten. Fotografier ihn danach.', 'Reading corner', 'Build yourself a place to read and read five pages. Photograph it afterwards.'),
  ('home-16', 'explore', 10, true, false, '{art,creative}'::text[], 'Dein Museum', 'Stell einen Gegenstand aus der Küche aus wie im Museum. Schreib ein Schild dazu und mach ein Foto.', 'Your museum', 'Exhibit something from your kitchen like in a museum. Write a label for it and take a photo.'),
  ('home-17', 'explore', 10, true, false, '{creative}'::text[], 'Handpuppe', 'Mach aus einer Socke eine Handpuppe und fotografier sie.', 'Sock puppet', 'Turn a sock into a puppet and photograph it.'),
  ('home-18', 'explore', 10, true, false, '{art,creative}'::text[], 'Wie in der Werbung', 'Fotografier eine Flasche Spülmittel so, als wäre sie ein teures Parfüm.', 'Like an ad', 'Photograph a bottle of washing-up liquid as if it were expensive perfume.'),
  ('home-19', 'explore', 10, true, false, '{music,creative}'::text[], 'Dein Konzert', 'Mach aus deinem Schreibtisch eine Bühne für ein Konzert. Fotografier, was am Mikrofon steht.', 'Your concert', 'Turn your desk into a concert stage. Photograph what is standing at the microphone.'),
  ('home-20', 'explore', 10, true, false, '{creative}'::text[], 'Mit achtzig', 'Leg auf dem Bett aus, was du mit achtzig anziehen würdest, und fotografier das Outfit.', 'At eighty', 'Lay out what you would wear at eighty on your bed and photograph the outfit.'),
  ('home-21', 'explore', 10, true, false, '{creative}'::text[], 'Papierboot', 'Falte ein Boot aus Papier und fotografier es auf einem Meer aus Stoff.', 'Paper boat', 'Fold a paper boat and photograph it on a sea of fabric.'),
  ('home-22', 'explore', 10, true, false, '{art,creative}'::text[], 'Schattentier', 'Mach mit einer Lampe und deiner Hand ein Tier an die Wand und fotografier den Schatten.', 'Shadow animal', 'Make an animal on the wall with a lamp and your hand and photograph the shadow.'),
  ('home-23', 'explore', 10, true, false, '{food}'::text[], 'Rezept von früher', 'Frag jemanden aus deiner Familie nach einem Rezept von früher und schreib es auf. Fotografier den Zettel.', 'Family recipe', 'Ask someone in your family for an old recipe and write it down. Photograph the note.'),
  ('home-24', 'explore', 10, true, false, '{free}'::text[], 'Blick aus dem Fenster', 'Schau fünf Minuten aus dem Fenster und leg das Handy weg. Fotografier danach, was sich bewegt hat.', 'Out of the window', 'Look out of the window for five minutes and put your phone away. Then photograph what moved.'),
  ('weekend-01', 'explore', 60, false, false, '{nature,free}'::text[], 'Eistee im Wald', 'Nimm etwas zu trinken mit, setz dich im Wald auf den Boden und bleib zwanzig Minuten. Fotografier deinen Platz.', 'Iced tea in the woods', 'Take something to drink, sit down in the woods and stay for twenty minutes. Photograph your spot.'),
  ('weekend-02', 'explore', 60, false, false, '{nature}'::text[], 'Frühstück draußen', 'Pack dir ein Frühstück ein und iss es an einem Platz, an dem du noch nie warst. Fotografier es vor dem ersten Bissen.', 'Breakfast outside', 'Pack a breakfast and eat it somewhere you have never been. Photograph it before the first bite.'),
  ('weekend-03', 'explore', 90, false, false, '{sport,nature}'::text[], 'Zehntausend Schritte', 'Geh zehntausend Schritte am Stück und fotografier, wo du beim letzten stehst.', 'Ten thousand steps', 'Walk ten thousand steps in one go and photograph where you are at the last one.'),
  ('weekend-04', 'explore', 60, false, false, '{art}'::text[], 'Ins Museum', 'Geh in ein Museum und such das Bild oder Ding, das du mit nach Hause nehmen würdest. Fotografier das Museum von außen.', 'To the museum', 'Go to a museum and find the piece you would take home. Photograph the museum from outside.'),
  ('weekend-05', 'explore', 60, false, false, '{food}'::text[], 'Einmal über den Markt', 'Geh auf einen Markt und kauf eine Zutat, mit der du noch nie gekocht hast. Fotografier sie.', 'Around the market', 'Go to a market and buy an ingredient you have never cooked with. Photograph it.'),
  ('weekend-06', 'explore', 45, false, false, '{nature,free}'::text[], 'Sonnenuntergang', 'Schau heute nach, wann die Sonne untergeht, und sei an einem Ort mit freier Sicht. Fotografier den Himmel.', 'Sunset', 'Check when the sun sets today and be somewhere with an open view. Photograph the sky.'),
  ('weekend-07', 'explore', 60, false, false, '{free}'::text[], 'Zwölfte Haltestelle', 'Steig in eine Linie, die du sonst nie nimmst, und fahr zwölf Haltestellen. Fotografier, wo du aussteigst.', 'Twelfth stop', 'Get on a line you never take and ride twelve stops. Photograph where you get off.'),
  ('weekend-08', 'explore', 45, false, false, '{art,creative}'::text[], 'Zeichnen im Park', 'Nimm Papier und Stift mit und zeichne eine halbe Stunde, was vor dir ist. Fotografier das Blatt mit dem Original dahinter.', 'Drawing in the park', 'Take pen and paper and draw what is in front of you for half an hour. Photograph the page with the real thing behind it.'),
  ('weekend-09', 'explore', 60, false, false, '{free}'::text[], 'Flohmarkt', 'Geh auf einen Flohmarkt oder in einen Secondhandladen und such das seltsamste Teil. Fotografier es, kaufen musst du es nicht.', 'Flea market', 'Go to a flea market or a second-hand shop and find the strangest thing. Photograph it, you do not have to buy it.'),
  ('weekend-10', 'explore', 90, false, false, '{nature,sport}'::text[], 'Raus aus der Stadt', 'Fahr mit den Öffis an den Stadtrand und geh von dort eine Stunde. Fotografier die Stadt von außen.', 'Out of town', 'Take public transport to the edge of town and walk for an hour from there. Photograph the city from outside.'),
  ('brave-01', 'brave', 15, false, false, '{free}'::text[], 'Danke sagen', 'Sag jemandem, der gerade für dich arbeitet, was dir gefallen hat. Fotografier danach den Ort.', 'Say thank you', 'Tell someone who is working for you right now what you liked. Photograph the place afterwards.'),
  ('brave-02', 'brave', 20, false, false, '{food}'::text[], 'Allein essen', 'Setz dich allein in ein Lokal und iss etwas, ohne aufs Handy zu schauen. Fotografier vorher deinen Teller.', 'Eat alone', 'Sit down in a café on your own and eat something without looking at your phone. Photograph your plate first.'),
  ('brave-03', 'brave', 10, false, false, '{free}'::text[], 'Nach dem Namen fragen', 'Frag jemanden, den du ständig siehst, nach dem Namen. Fotografier, wo ihr euch immer begegnet.', 'Ask for the name', 'Ask someone you see all the time for their name. Photograph where you always meet.'),
  ('brave-04', 'brave', 15, false, false, '{music}'::text[], 'Lied empfehlen lassen', 'Frag jemanden, den du nicht kennst, nach einem Lied und hör es auf dem Heimweg. Fotografier den Weg dazu.', 'Song tip', 'Ask someone you do not know for a song and listen to it on the way home. Photograph the way.'),
  ('brave-05', 'brave', 15, false, false, '{food}'::text[], 'Bestell für mich', 'Lass im Café die Person hinter der Theke für dich aussuchen. Fotografier, was du bekommst.', 'Order for me', 'Let the person behind the counter choose for you. Photograph what you get.'),
  ('brave-06', 'brave', 10, false, false, '{free}'::text[], 'Neben jemanden setzen', 'Setz dich in der Uni oder im Park neben jemanden, den du nicht kennst, und fang ein Gespräch an. Fotografier danach die Bank.', 'Sit next to someone', 'Sit down next to someone you do not know at uni or in the park and start a conversation. Photograph the bench afterwards.'),
  ('brave-07', 'brave', 20, false, false, '{sport}'::text[], 'Mitspielen', 'Such einen Platz, auf dem gerade gespielt wird, und frag, ob du mitmachen kannst. Fotografier den Platz.', 'Join in', 'Find a court where people are playing and ask if you can join. Photograph the court.'),
  ('brave-08', 'brave', 15, false, false, '{music,creative}'::text[], 'Straßenkonzert', 'Sing oder pfeif draußen ein ganzes Lied, sodass man es hört. Fotografier deine Bühne.', 'Street concert', 'Sing or whistle a whole song outside so that people can hear it. Photograph your stage.'),
  ('brave-09', 'brave', 20, false, false, '{party}'::text[], 'Heute Abend', 'Schreib jemandem aus deinem Kurs und schlag etwas für heute Abend vor. Fotografier, wo ihr euch trefft oder treffen würdet.', 'Tonight', 'Write to someone from your course and suggest something for tonight. Photograph where you will meet or would meet.'),
  ('brave-10', 'brave', 15, false, false, '{art,creative}'::text[], 'Porträt auf Papier', 'Frag jemanden, ob du die Person in einer Minute zeichnen darfst. Fotografier die Zeichnung.', 'One-minute portrait', 'Ask someone if you may draw them in one minute. Photograph the drawing.'),
  ('brave-11', 'brave', 60, false, false, '{creative,party}'::text[], 'Offener Abend', 'Geh zu einem offenen Treff, bei dem du niemanden kennst, zum Beispiel Spieleabend oder Chorprobe. Fotografier den Eingang.', 'Open evening', 'Go to an open meet-up where you know nobody, for example a games night or a choir rehearsal. Photograph the entrance.'),
  ('brave-12', 'brave', 45, false, false, '{sport}'::text[], 'Probestunde', 'Mach eine Probestunde in etwas, das du noch nie probiert hast. Fotografier den Ort.', 'Trial lesson', 'Take a trial lesson in something you have never tried. Photograph the place.'),
  ('friends-01', 'explore', 20, false, true, '{food}'::text[], 'Blind bestellen', 'Bestellt im Café füreinander, ohne es vorher zu verraten. Fotografier, was du bekommen hast.', 'Blind order', 'Order for each other in a café without saying what. Photograph what you got.'),
  ('friends-02', 'explore', 20, false, true, '{free}'::text[], 'Drei Abbiegungen', 'Geht los und entscheidet an drei Ecken abwechselnd, wohin. Fotografier, wo ihr landet.', 'Three turns', 'Start walking and take turns deciding at three corners. Photograph where you end up.'),
  ('friends-03', 'explore', 15, false, true, '{sport}'::text[], 'Rennen bis zur Laterne', 'Sucht euch eine freie Strecke und lauft um die Wette. Fotografier das Ziel.', 'Race to the lamp post', 'Find a clear stretch and race each other. Photograph the finish.'),
  ('friends-04', 'explore', 15, false, true, '{art,creative}'::text[], 'Statue spielen', 'Stellt zu zweit eine Statue aus der Stadt nach. Fotografier das Original.', 'Play statue', 'Copy a statue in the city with two people. Photograph the original.'),
  ('friends-05', 'social_light', 20, false, true, '{free}'::text[], 'Zwei Wahrheiten, eine Lüge', 'Erzählt euch auf einer Bank je zwei wahre Dinge und eine Lüge. Fotografier die Bank.', 'Two truths, one lie', 'Sit on a bench and tell each other two true things and a lie. Photograph the bench.'),
  ('friends-06', 'social_light', 30, false, true, '{nature,food}'::text[], 'Picknick', 'Jeder bringt eine Sache zu essen mit, ohne sich abzusprechen. Fotografier, was zusammenkommt.', 'Picnic', 'Everyone brings one thing to eat without agreeing first. Photograph what you end up with.'),
  ('friends-07', 'explore', 60, false, true, '{nature,sport}'::text[], 'Auf den höchsten Punkt', 'Geht zusammen zu Fuß auf den höchsten Punkt, den ihr heute schafft. Fotografier die Aussicht.', 'To the highest point', 'Walk to the highest point you can reach today. Photograph the view.'),
  ('friends-08', 'brave', 20, false, true, '{party,music}'::text[], 'Tanzen auf dem Platz', 'Tanzt zusammen ein ganzes Lied auf einem Platz in der Stadt. Fotografier eure Tanzfläche.', 'Dance on the square', 'Dance to a whole song together on a square in the city. Photograph your dance floor.'),
  ('friends-09', 'explore', 45, false, true, '{food}'::text[], 'Einmal um die Welt', 'Holt euch Essen aus einem Land, in dem keiner von euch war. Fotografier es, bevor ihr teilt.', 'Around the world', 'Get food from a country none of you has been to. Photograph it before you share.')
), added as (
  insert into public.quests (slug, tier, xp, duration_minutes, indoor, needs_company, interests)
  select v.slug, v.tier, t.default_xp, v.minutes, v.indoor, v.company, v.interests
  from v join public.quest_tiers t on t.id = v.tier
  on conflict (slug) do nothing
  returning id, slug
)
insert into public.quest_translations (quest_id, language, title, description)
select added.id, l.language, l.title, l.description
from added join v on v.slug = added.slug
cross join lateral (values ('de', v.title_de, v.text_de), ('en', v.title_en, v.text_en)) l(language, title, description);

-- Kept as a function, so quests added later can be tagged the same way.
create function private.tag_quests()
returns void
language sql security definer set search_path = ''
as $$
  -- Somebody has to be there in person.
  update public.quests q set needs_company = true
  from public.quest_translations t
  where t.quest_id = q.id and t.language = 'de' and not q.needs_company
    and t.title = any (array['Pause zu zweit', 'Wer wirft weiter?', 'Runde zu zweit', 'Zwei Blicke', 'Zu zweit am Wasser', 'Zusammen in die Pause', 'Wer wohnt da oben?', 'Treffen in der Mitte', 'Zwei Enden', 'Oben treffen', 'Ich sehe was', 'Neuer Treffpunkt', 'Treffen um drei', 'Zu zweit verlaufen', 'Abholen', 'Eine Runde im Prater', 'Eine Runde zu zweit', 'Am Rochusmarkt', 'Zwei Seiten der Stadt', 'Von unten nach oben', 'Wer sitzt wo?', 'Woran erkennst du Graz?', 'Über den Lendplatz']);

  -- Drawing, writing, things on the desk: fine at home, no reason to go out.
  update public.quests q set indoor = true
  from public.quest_translations t
  where t.quest_id = q.id and t.language = 'de' and q.slug like 'start-any-%' and not q.indoor
    and q.duration_minutes <= 10 and t.title <> all (array['Ein Gesicht', 'Nur der Schatten', 'Deine Ärmelfarbe', 'Himmel mit Ecken', 'Eine Linie weiter', 'In einer Reihe', 'Abgegriffen', 'Rau und glatt', 'Hinhören', 'Wenn alle weg sind', 'Um die Kurve', 'Unter den Schuhen', 'Umweg zum Baum', 'Hundert Schritte', 'Einmal im Kreis', 'Einer Farbe folgen', 'Hin und zurück', 'Post von hier', 'Das passt zu dir', 'Ein Stück Heimat', 'Zu groß']);

  update public.quests q set interests = x.tags
  from (
    select q2.id, array_remove(array[
      case when t.text ~* 'park|baum|wald|wasser|ufer|wiese|blatt|\mtier|himmel|garten|insel|\msee\M|sonnen|pflanze' or q2.slug ~ '^spot-.*-[pwv][0-9]+-' then 'nature' end,
      case when t.text ~* 'kunst|statue|skulptur|figur|museum|fassade|muster|foto aus drei|symmetr|graffiti|spiegel' or q2.slug ~ '^spot-.*-[nd][0-9]+-' then 'art' end,
      case when t.text ~* 'kaffee|café|essen|\mmarkt|bäcker|picknick|kochen|\mtrink|zutat' then 'food' end,
      case when t.text ~* 'musik|konzert|\mlied|song|bühne|melodie|geräusch' then 'music' end,
      case when t.text ~* 'zu fuß|geh (zehn|einmal|über|bis|hundert|fünf)|schritte|\mrauf\M|wirf|werft|runde' then 'sport' end,
      case when t.text ~* 'zeichne|erfinde|überleg dir|filmplakat|stell dir vor|denk dir|bau |falte' then 'creative' end,
      case when t.text ~* 'pubquiz|open mic|tanz|programm|abend' then 'party' end,
      case when t.text ~* 'plakat|aushang|viertel|gasse|straße' then 'free' end
    ], null) as tags
    from public.quests q2
    join lateral (select tr.title || ' ' || tr.description as text from public.quest_translations tr
                  where tr.quest_id = q2.id and tr.language = 'de') t on true
    where q2.interests = '{}'
  ) x
  where q.id = x.id and x.tags <> '{}';
$$;
revoke execute on function private.tag_quests() from public, anon, authenticated;
select private.tag_quests();
