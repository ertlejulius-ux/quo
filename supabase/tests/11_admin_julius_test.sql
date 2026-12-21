-- The admin migration only touches an existing @julius.
\set ON_ERROR_STOP 1
reset role;
do $$ begin
  assert (select count(*) from public.admins a join public.profiles p on p.id = a.user_id
          where lower(p.username) = 'julius') <= 1, 'at most one julius admin';
end $$;
select 'ADMIN JULIUS TESTS PASSED' as result;
