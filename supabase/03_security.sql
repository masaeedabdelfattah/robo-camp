-- ROBO CAMP — 03: Row Level Security, grants, realtime.

alter table public.members          enable row level security;
alter table public.attendance       enable row level security;
alter table public.attendance_audit enable row level security;
alter table public.staff            enable row level security;
alter table public.event_settings   enable row level security;
alter table public.event_days       enable row level security;
alter table public.projects         enable row level security;

-- Start from nothing, then grant exactly what each role needs.
revoke all on public.members, public.attendance, public.attendance_audit, public.staff,
  public.event_settings, public.event_days, public.projects from anon, authenticated;

grant select on public.event_settings, public.event_days, public.projects to anon, authenticated;
grant update on public.event_settings, public.event_days to authenticated;
grant insert, delete on public.projects to authenticated;
grant select on public.members, public.attendance, public.attendance_audit to authenticated;
grant update (full_name, email, phone, institution, academic_level, notes, status, competing)
  on public.members to authenticated;

create policy read_settings on public.event_settings for select using (true);
create policy read_days     on public.event_days     for select using (true);
create policy read_projects on public.projects       for select using (true);
create policy admin_settings on public.event_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_days     on public.event_days     for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_proj_add on public.projects for insert to authenticated with check (public.is_admin());
create policy admin_proj_del on public.projects for delete to authenticated using (public.is_admin());

-- Personal data: administrators only. Organizers never read the members table.
create policy admin_read_members   on public.members for select to authenticated using (public.is_admin());
create policy admin_update_members on public.members for update to authenticated using (public.is_admin()) with check (public.is_admin());
-- Attendance rows hold no personal data; staff need them for live counters.
create policy staff_read_attendance on public.attendance for select to authenticated using (public.is_staff());
create policy admin_read_audit      on public.attendance_audit for select to authenticated using (public.is_admin());
-- (public.staff has no policy: it is reachable only through my_role().)

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.register_member(text,text,text,text,text,text),
  public.get_card(uuid), public.public_stats() to anon, authenticated;
grant execute on function public.my_role(), public.is_staff(), public.is_admin(), public.today_summary(),
  public.check_in(text,boolean), public.set_attendance(uuid,int,boolean) to authenticated;

alter publication supabase_realtime add table public.attendance, public.members;
