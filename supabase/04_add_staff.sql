-- ROBO CAMP — 04: give roles to users you created in Supabase → Authentication → Users.
-- Replace the two emails, then run.
insert into public.staff (user_id, role)
select id, 'admin' from auth.users where email = 'masaeedabdelfattah@gmail.com'
on conflict (user_id) do update set role = excluded.role;

insert into public.staff (user_id, role)
select id, 'organizer' from auth.users where email = 'mariamsmarey0000@gmail.com'
on conflict (user_id) do update set role = excluded.role;

select u.email, s.role from public.staff s join auth.users u on u.id = s.user_id;











