-- Makes the existing account @julius an admin. Only an account that already exists
-- when this runs gets the role: a later sign-up with that name gets nothing.
insert into public.admins (user_id, role)
select id, 'admin' from public.profiles where lower(username) = 'julius'
on conflict (user_id) do update set role = 'admin';
