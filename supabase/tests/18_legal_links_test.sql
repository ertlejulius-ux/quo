-- The app must not point to placeholder pages.
\set ON_ERROR_STOP 1
reset role;
do $$
begin
  assert (select value::text not like '%example.com%' and value ->> 'privacy' like 'https://%/datenschutz.html'
          from public.app_config where key = 'links'), 'placeholder links left';
end $$;
