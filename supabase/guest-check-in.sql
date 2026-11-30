begin;

alter table public.club_attendance_sessions
  add column if not exists allow_guests boolean not null default false;

create table if not exists public.club_guest_attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.club_attendance_sessions(id) on delete cascade,
  guest_name text not null check (char_length(guest_name) between 2 and 100),
  grade smallint not null check (grade between 9 and 12),
  checked_in_at timestamptz not null default now(),
  unique (session_id, guest_name, grade)
);
create unique index if not exists club_guest_attendance_name_idx
  on public.club_guest_attendance (session_id, lower(guest_name), grade);
create index if not exists club_guest_attendance_time_idx
  on public.club_guest_attendance (session_id, checked_in_at);
alter table public.club_guest_attendance enable row level security;
revoke all on public.club_guest_attendance from public, anon, authenticated;
grant select on public.club_guest_attendance to authenticated;
drop policy if exists "Organizers read guest attendance" on public.club_guest_attendance;
create policy "Organizers read guest attendance" on public.club_guest_attendance
  for select to authenticated using (exists (
    select 1 from public.club_attendance_sessions s
    where s.id = session_id and public.can_manage_club(s.club_id)
  ));

create or replace function public.get_guest_check_in(p_code text)
returns table(club_name text, session_label text)
language sql stable security definer set search_path = ''
as $$
  select c.name, s.label
  from public.club_attendance_sessions s join public.clubs c on c.id = s.club_id
  where s.code = p_code and s.allow_guests and s.active
    and s.starts_at <= now() and (s.expires_at is null or s.expires_at > now())
$$;

create or replace function public.submit_guest_check_in(p_code text, p_name text, p_grade integer)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  target public.club_attendance_sessions%rowtype;
  normalized_name text;
  current_time_stamp timestamptz;
begin
  if auth.uid() is not null or p_code is null or p_code !~ '^[A-Z0-9]{8}$'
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

revoke all on function public.get_guest_check_in(text) from public, authenticated;
revoke all on function public.submit_guest_check_in(text, text, integer) from public, authenticated;
grant execute on function public.get_guest_check_in(text) to anon;
grant execute on function public.submit_guest_check_in(text, text, integer) to anon;

commit;
