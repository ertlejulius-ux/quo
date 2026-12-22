-- Real addresses for terms, privacy and help. Links an admin already changed stay as they are.
update public.app_config c
set value = c.value || (
  select coalesce(jsonb_object_agg(n.key, n.value), '{}'::jsonb)
  from jsonb_each_text('{
    "terms": "https://ertlejulius-ux.github.io/obliko/agb.html",
    "privacy": "https://ertlejulius-ux.github.io/obliko/datenschutz.html",
    "support": "https://ertlejulius-ux.github.io/obliko/support.html",
    "website": "https://ertlejulius-ux.github.io/obliko/"}'::jsonb) n
  where coalesce(c.value ->> n.key, 'example.com') like '%example.com%')
where c.key = 'links';
