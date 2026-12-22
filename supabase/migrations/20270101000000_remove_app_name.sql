-- The app has no public name yet. Removes the old working title from texts and
-- settings. Values the team already changed in the admin area stay untouched.
update public.app_config set value = v.new
from (values
  ('app.store_urls',
   '{"ios": "https://apps.apple.com/", "android": "https://play.google.com/store/apps/details?id=at.quoapp.quo"}'::jsonb,
   '{"ios": "https://apps.apple.com/", "android": "https://play.google.com/store/apps/details?id=at.tagesquest.app"}'::jsonb),
  ('app.maintenance',
   '{"enabled": false, "message": {"de": "Wir machen Quo gerade besser. Bitte versuch es gleich nochmal.", "en": "We are improving Quo right now. Please try again in a moment."}}',
   '{"enabled": false, "message": {"de": "Wir machen die App gerade besser. Bitte versuch es gleich nochmal.", "en": "We are improving the app right now. Please try again in a moment."}}'),
  ('links',
   '{"terms": "https://example.com/quo/agb", "privacy": "https://example.com/quo/datenschutz", "support": "mailto:support@example.com", "website": "https://example.com/quo"}',
   '{"terms": "https://example.com/agb", "privacy": "https://example.com/datenschutz", "support": "mailto:support@example.com", "website": "https://example.com"}'),
  ('share.invite_base_url', '"https://example.com/quo/i/"', '"https://example.com/i/"'),
  ('share.hashtag', '"#quoapp"', '""')
) as v(key, old, new)
where app_config.key = v.key and app_config.value = v.old;

update public.achievements
set description = '{"de": "5 Freund:innen in der App.", "en": "5 friends in the app."}'
where description = '{"de": "5 Freund:innen auf Quo.", "en": "5 friends on Quo."}'::jsonb;

-- Links inside the app now use the neutral scheme.
update public.announcements set cta_url = replace(cta_url, 'quo://', 'tagesquest://')
where cta_url like 'quo://%';
