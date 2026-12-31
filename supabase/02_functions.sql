-- ROBO CAMP — 02: server-side functions (all writes from the browser go through these or RLS).

create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.staff where user_id = auth.uid()
$$;
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.staff where user_id = auth.uid()) $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.staff where user_id = auth.uid() and role = 'admin') $$;

create or replace function public.event_today() returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone timezone)::date from public.event_settings
$$;

create or replace function public.member_card(m public.members) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('member_code', m.member_code, 'full_name', m.full_name,
    'qr_token', m.qr_token, 'status', m.status, 'created_at', m.created_at)
$$;

-- Public registration. Returns only the new member's own card.
create or replace function public.register_member(
  p_full_name text, p_email text, p_phone text, p_institution text, p_level text, p_notes text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.members; v_constraint text;
begin
  if not (select registration_open from public.event_settings) then raise exception 'REGISTRATION_CLOSED'; end if;
  -- Checked first so a repeated email does not consume a Member ID number (the unique index still guards races).
  if exists (select 1 from public.members where lower(email) = lower(btrim(p_email))) then raise exception 'EMAIL_EXISTS'; end if;
  begin
    insert into public.members(full_name, email, phone, institution, academic_level, notes)
    values (btrim(regexp_replace(p_full_name, '\s+', ' ', 'g')), lower(btrim(p_email)),
            regexp_replace(p_phone, '[\s\-()]', '', 'g'), btrim(p_institution), p_level,
            nullif(btrim(coalesce(p_notes, '')), ''))
    returning * into m;
  exception
    when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'members_email_unique' then raise exception 'EMAIL_EXISTS'; end if;
      raise;
    when check_violation or not_null_violation then raise exception 'INVALID_INPUT';
  end;
  return public.member_card(m);
end $$;

-- A card can only be fetched with its unguessable token.
create or replace function public.get_card(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.member_card(m) from public.members m where m.qr_token = p_token
$$;

-- Aggregate numbers only: no personal data.
create or replace function public.public_stats() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'members',     (select count(*) from public.members where status <> 'cancelled'),
    'days',        (select count(*) from public.event_days),
    'projects',    (select count(*) from public.projects),
    'competitors', (select count(*) from public.members where competing and status <> 'cancelled'))
$$;

create or replace function public.today_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_day smallint;
begin
  if not public.is_staff() then raise exception 'NOT_AUTHORIZED'; end if;
  select day_no into v_day from public.event_days where event_date = public.event_today();
  return jsonb_build_object(
    'day_no', v_day, 'date', public.event_today(),
    'present', (select count(*) from public.attendance where day_no = v_day),
    'total', (select count(*) from public.members where status <> 'cancelled'));
end $$;

-- The scanner's only write path. The server decides the day; the client cannot.
create or replace function public.check_in(p_input text, p_manual boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  m public.members; v_day smallint; v_at timestamptz; v_status text;
  v_in text := upper(btrim(coalesce(p_input, '')));
begin
  if not public.is_staff() then raise exception 'NOT_AUTHORIZED'; end if;

  if p_manual then
    if v_in ~ '^[0-9]{1,12}$' then
      select * into m from public.members where member_no = v_in::bigint;
    else
      select * into m from public.members where member_code = v_in;
    end if;
  elsif v_in ~ '^RB1:[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$' then
    select * into m from public.members where qr_token = substr(v_in, 5)::uuid;
  end if;

  if m.id is null then return jsonb_build_object('status', 'invalid'); end if;
  if m.status = 'cancelled' then
    return jsonb_build_object('status', 'cancelled', 'member_code', m.member_code, 'full_name', m.full_name);
  end if;

  select day_no into v_day from public.event_days where event_date = public.event_today();
  if v_day is null then
    return jsonb_build_object('status', 'no_event_today', 'member_code', m.member_code, 'full_name', m.full_name);
  end if;

  -- Atomic: if two devices scan the same badge together, exactly one row is inserted.
  insert into public.attendance(member_id, day_no, method, recorded_by)
  values (m.id, v_day, case when p_manual then 'manual' else 'qr' end, auth.uid())
  on conflict on constraint attendance_once_per_day do nothing
  returning checked_in_at into v_at;

  if v_at is null then
    v_status := 'duplicate';
    select checked_in_at into v_at from public.attendance where member_id = m.id and day_no = v_day;
  else
    v_status := 'success';
  end if;

  return jsonb_build_object('status', v_status, 'member_code', m.member_code, 'full_name', m.full_name,
    'day_no', v_day, 'checked_in_at', v_at,
    'present', (select count(*) from public.attendance where day_no = v_day));
end $$;

-- Admin-only attendance correction.
create or replace function public.set_attendance(p_member uuid, p_day int, p_present boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_AUTHORIZED'; end if;
  if p_present then
    insert into public.attendance(member_id, day_no, method, recorded_by)
    values (p_member, p_day, 'admin', auth.uid())
    on conflict on constraint attendance_once_per_day do nothing;
  else
    delete from public.attendance where member_id = p_member and day_no = p_day;
  end if;
end $$;
