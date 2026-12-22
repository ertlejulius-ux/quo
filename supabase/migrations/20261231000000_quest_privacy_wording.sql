-- Social quests: the proof photo shows the place, never the stranger.
update public.quest_translations t set description = v.description
from (values
  ('vie-stephansplatz-music', 'de', 'Hör am Stephansplatz einem Straßenmusiker ein ganzes Lied lang zu und applaudiere. Fotografiere den Platz, nicht die Person.'),
  ('vie-stephansplatz-music', 'en', 'Listen to a street musician at Stephansplatz for a whole song and applaud. Photograph the square, not the person.'),
  ('graz-hauptplatz-photo', 'de', 'Biete am Hauptplatz jemandem an, ein Foto für sie oder ihn zu machen. Dein Beweisfoto zeigt den Platz, nicht die Person.'),
  ('graz-hauptplatz-photo', 'en', 'Offer to take a photo for someone at the Hauptplatz. Your proof shows the square, not the person.'),
  ('social-ask-tip', 'de', 'Frag jemanden in einem kleinen Geschäft nach dem Lieblingsort im Bezirk und geh hin. Fotografiere den Ort.'),
  ('social-ask-tip', 'en', 'Ask someone in a small shop for their favourite spot in the district, then go there. Photograph the spot.')
) as v(slug, language, description)
join public.quests q on q.slug = v.slug
where t.quest_id = q.id and t.language = v.language;
