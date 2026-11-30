begin;

alter table public.club_guest_attendance
  add column if not exists osis_number text check (osis_number ~ '^[0-9]{9}$'),
  add column if not exists so_number text check (char_length(so_number) <= 50 and so_number !~ '[[:cntrl:]]');

alter table public.club_guest_attendance
  drop constraint if exists club_guest_attendance_session_id_guest_name_grade_key;
drop index if exists public.club_guest_attendance_name_idx;
create unique index if not exists club_guest_attendance_session_osis_idx
  on public.club_guest_attendance (session_id, osis_number) where osis_number is not null;

drop function if exists public.submit_guest_check_in(text, text, integer);

create or replace function public.submit_guest_check_in(p_code text, p_name text, p_grade integer, p_osis_number text, p_so_number text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  target public.club_attendance_sessions%rowtype;
  normalized_name text;
  normalized_so text := nullif(btrim(p_so_number), '');
  current_time_stamp timestamptz;
begin
  if auth.uid() is not null or p_code is null or p_code !~ '^[A-Z0-9]{8}$'
    or p_osis_number is null or p_osis_number !~ '^[0-9]{9} or char_length(p_name) > 200 or p_grade is null or p_grade not between 9 and 12 then
    return 'invalid';
  end if;
  normalized_name := btrim(regexp_replace(p_name, '[[:space:]]+', ' ', 'g'));
  if char_length(normalized_name) not between 2 and 100 then return 'invalid'; end if;

  select * into target from public.club_attendance_sessions where code = p_code for update;
  current_time_stamp := clock_timestamp();
  if target.id is null or not target.allow_guests or not target.active
    or target.starts_at > current_time_stamp or target.expires_at <= current_time_stamp then
    return 'unavailable';
  end if;

  -- Session quota permits bursts from school networks without relying on client IPs.
  if (select count(*) from public.club_guest_attendance
      where session_id = target.id and checked_in_at > current_time_stamp - interval '1 minute') >= 180 then
    return 'busy';
  end if;
  insert into public.club_guest_attendance (session_id, guest_name, grade, checked_in_at, osis_number, so_number)
    values (target.id, normalized_name, p_grade, current_time_stamp, p_osis_number, normalized_so)
    on conflict do nothing;
  -- Identical responses reveal nothing about who has already submitted.
  return 'accepted';
end;
$$;
    or char_length(normalized_so) > 50 or normalized_so ~ '[[:cntrl:]]'
    or p_name is null or char_length(p_name) > 200 or p_grade is null or p_grade not between 9 and 12 then
    return 'invalid';
  end if;
  normalized_name := btrim(regexp_replace(p_name, '[[:space:]]+', ' ', 'g'));
  if char_length(normalized_name) not between 2 and 100 then return 'invalid'; end if;

  select * into target from public.club_attendance_sessions where code = p_code for update;
  current_time_stamp := clock_timestamp();
  if target.id is null or not target.allow_guests or not target.active
    or target.starts_at > current_time_stamp or target.expires_at <= current_time_stamp then
    return 'unavailable';
  end if;

  -- Session quota permits bursts from school networks without relying on client IPs.
  if (select count(*) from public.club_guest_attendance
      where session_id = target.id and checked_in_at > current_time_stamp - interval '1 minute') >= 180 then
    return 'busy';
  end if;
  insert into public.club_guest_attendance (session_id, guest_name, grade, checked_in_at)
    values (target.id, normalized_name, p_grade, current_time_stamp)
    on conflict do nothing;
  -- Identical responses reveal nothing about who has already submitted.
  return 'accepted';
end;
$$;
revoke all on function public.submit_guest_check_in(text, text, integer, text, text) from public, authenticated;
grant execute on function public.submit_guest_check_in(text, text, integer, text, text) to anon;

create or replace function public.get_club_attendance_records(
  p_club_id uuid,
  p_limit integer default 1000
)
returns table (
  id uuid,
  session_id uuid,
  session_label text,
  profile_id uuid,
  member_name text,
  osis_number text,
  so_number text,
  checked_in_at timestamptz,
  comments text
)
language plpgsql
stable
security definer set search_path = public
as $$
begin
  if not public.can_manage_club(p_club_id) then
    raise exception 'Club attendance access denied' using errcode = '42501';
  end if;

  return query
  select combined.* from (
  select
    record.id,
    record.session_id,
    session.label,
    record.profile_id,
    coalesce(nullif(profile.full_name, ''), 'Club member'),
    profile.osis_number,
    profile.so_number,
    record.checked_in_at,
    record.comments
  from public.club_attendance_records record
  join public.club_attendance_sessions session on session.id = record.session_id
  join public.profiles profile on profile.id = record.profile_id
  where record.club_id = p_club_id
  union all
  select guest.id, guest.session_id, session.label, null::uuid, guest.guest_name,
    guest.osis_number, guest.so_number, guest.checked_in_at, null::text
  from public.club_guest_attendance guest
  join public.club_attendance_sessions session on session.id = guest.session_id
  where session.club_id = p_club_id
    and not exists (
      select 1 from public.club_attendance_records member
      join public.profiles student on student.id = member.profile_id
      where member.session_id = guest.session_id and student.osis_number = guest.osis_number
    )
  ) combined
  order by combined.checked_in_at desc, combined.id
  limit least(greatest(coalesce(p_limit, 1000), 1), 2000);
end;
$$;

revoke all on function public.get_club_attendance_records(uuid, integer) from public, anon;
grant execute on function public.get_club_attendance_records(uuid, integer) to authenticated;

commit;
