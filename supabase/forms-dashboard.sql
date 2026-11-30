begin;

alter table public.club_custom_tables alter column club_id drop not null;
alter table public.club_custom_tables add column if not exists archived boolean not null default false;
alter table public.club_custom_tables add column if not exists response_limit integer check (response_limit between 1 and 100000);
create unique index if not exists independent_form_name_idx on public.club_custom_tables(created_by,name) where club_id is null;

create table if not exists public.form_collaborators (
  table_id uuid not null references public.club_custom_tables(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('editor','viewer')),
  primary key (table_id,user_id)
);
alter table public.form_collaborators enable row level security;
revoke all on public.form_collaborators from public, anon, authenticated;
revoke all on public.club_custom_tables, public.club_custom_table_rows, public.club_custom_form_links from public, anon;

create or replace function public.form_access(p_table_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when public.is_admin() or (t.club_id is null and t.created_by = auth.uid())
      or (t.club_id is not null and public.can_manage_club_forms(t.club_id)) then 'owner'
    else collaborator.role
  end
  from public.club_custom_tables t
  left join public.form_collaborators collaborator on collaborator.table_id=t.id and collaborator.user_id=auth.uid()
  where t.id=p_table_id and auth.uid() is not null
$$;

create or replace function public.form_collaborator_list(p_table_id uuid)
returns table(email text, role text)
language sql stable security definer set search_path = '' as $$
  select u.email::text, c.role from public.form_collaborators c
  join auth.users u on u.id=c.user_id
  where c.table_id=p_table_id and public.form_access(p_table_id)='owner'
  order by u.email
$$;

create or replace function public.set_form_collaborator(p_table_id uuid,p_email text,p_role text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if public.form_access(p_table_id) is distinct from 'owner' then
    raise exception 'Form owner required' using errcode='42501';
  end if;
  if p_role is null or p_role not in ('editor','viewer','remove') then return false; end if;
  select p.id into target from public.profiles p join auth.users u on u.id=p.id
  where lower(u.email)=lower(btrim(p_email)) and u.email_confirmed_at is not null
    and split_part(lower(u.email),'@',2) in ('nycstudents.net','schools.nyc.gov','school.doe.gov');
  if target is null or target=auth.uid() then return false; end if;
  if p_role='remove' then
    delete from public.form_collaborators where table_id=p_table_id and user_id=target;
    return found;
  end if;
  insert into public.form_collaborators(table_id,user_id,role) values(p_table_id,target,p_role)
    on conflict(table_id,user_id) do update set role=excluded.role;
  return true;
end;
$$;

revoke all on function public.form_access(uuid), public.form_collaborator_list(uuid), public.set_form_collaborator(uuid,text,text) from public, anon;
grant execute on function public.form_access(uuid), public.form_collaborator_list(uuid), public.set_form_collaborator(uuid,text,text) to authenticated;

revoke update on public.club_custom_tables from authenticated;
grant update(name,description,columns,archived,response_limit) on public.club_custom_tables to authenticated;
revoke update on public.club_custom_form_links from authenticated;
grant update(active) on public.club_custom_form_links to authenticated;
revoke update on public.club_custom_table_rows from authenticated;
grant update(data,updated_by) on public.club_custom_table_rows to authenticated;

drop policy if exists "Board reads custom tables" on public.club_custom_tables;
-- INSERT ... RETURNING also evaluates SELECT policy for the new row.
-- Check ownership from the row itself because form_access reads a statement snapshot.
create policy "Board reads custom tables" on public.club_custom_tables for select to authenticated using (
  public.is_admin()
  or (club_id is null and created_by = auth.uid())
  or (club_id is not null and public.can_manage_club_forms(club_id))
  or public.form_access(id) in ('editor', 'viewer')
);
drop policy if exists "Board creates custom tables" on public.club_custom_tables;
create policy "Board creates custom tables" on public.club_custom_tables for insert to authenticated
  with check(created_by=auth.uid() and (
    case when club_id is null then exists (
      select 1 from public.profiles p where p.id=auth.uid() and p.role in ('teacher','advisor','staff','admin')
    ) else public.is_admin() or public.can_manage_club_forms(club_id) end
  ));
drop policy if exists "Board updates custom tables" on public.club_custom_tables;
create policy "Board updates custom tables" on public.club_custom_tables for update to authenticated using(public.form_access(id) in ('owner','editor')) with check(public.form_access(id) in ('owner','editor'));
drop policy if exists "Board deletes custom tables" on public.club_custom_tables;
create policy "Board deletes custom tables" on public.club_custom_tables for delete to authenticated using(public.form_access(id)='owner');
drop policy if exists "Board reads custom rows" on public.club_custom_table_rows;
create policy "Board reads custom rows" on public.club_custom_table_rows for select to authenticated using(public.form_access(table_id) is not null);
drop policy if exists "Board creates custom rows" on public.club_custom_table_rows;
create policy "Board creates custom rows" on public.club_custom_table_rows for insert to authenticated with check(created_by=auth.uid() and public.form_access(table_id)='owner');
drop policy if exists "Board updates custom rows" on public.club_custom_table_rows;
create policy "Board updates custom rows" on public.club_custom_table_rows for update to authenticated using(public.form_access(table_id)='owner') with check(updated_by=auth.uid() and public.form_access(table_id)='owner');
drop policy if exists "Board deletes custom rows" on public.club_custom_table_rows;
create policy "Board deletes custom rows" on public.club_custom_table_rows for delete to authenticated using(public.form_access(table_id)='owner');
drop policy if exists "Board reads form links" on public.club_custom_form_links;
create policy "Board reads form links" on public.club_custom_form_links for select to authenticated using(public.form_access(table_id) in ('owner','editor'));
drop policy if exists "Board creates form links" on public.club_custom_form_links;
create policy "Board creates form links" on public.club_custom_form_links for insert to authenticated with check(created_by=auth.uid() and public.form_access(table_id) in ('owner','editor'));
drop policy if exists "Board updates form links" on public.club_custom_form_links;
create policy "Board updates form links" on public.club_custom_form_links for update to authenticated using(public.form_access(table_id) in ('owner','editor')) with check(public.form_access(table_id) in ('owner','editor'));
drop policy if exists "Board deletes form links" on public.club_custom_form_links;
create policy "Board deletes form links" on public.club_custom_form_links for delete to authenticated using(public.form_access(table_id) in ('owner','editor'));

create or replace function public.get_public_custom_form(p_token text) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('id',t.id,'name',t.name,'description',t.description,'columns',t.columns,'club_name',coalesce(c.name,'Hatchx Forms'))
 from public.club_custom_form_links l join public.club_custom_tables t on t.id=l.table_id left join public.clubs c on c.id=t.club_id
 where p_token ~ '^[A-Za-z0-9_-]{32}$'
   and l.token_hash=encode(extensions.digest(p_token::bytea,'sha256'::text),'hex') and not t.archived and l.active and (l.expires_at is null or l.expires_at>now())
 limit 1;
$$;

create or replace function public.submit_public_custom_form(p_token text,p_data jsonb) returns uuid
language plpgsql security definer set search_path=public as $$
declare target_table uuid; target_columns jsonb; max_responses integer; result_id uuid;
begin
 if p_token !~ '^[A-Za-z0-9_-]{32}$' then raise exception 'Form link is invalid or expired' using errcode='P0002'; end if;
 select l.table_id,t.columns,t.response_limit into target_table,target_columns,max_responses
 from public.club_custom_form_links l join public.club_custom_tables t on t.id=l.table_id
 where l.token_hash=encode(extensions.digest(p_token::bytea,'sha256'::text),'hex') and not t.archived and l.active and (l.expires_at is null or l.expires_at>now()) for update of t,l;
 if target_table is null then raise exception 'Form link is invalid or expired' using errcode='P0002'; end if;
 if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'Invalid response' using errcode='23514'; end if;
 if octet_length(p_data::text)>65536 or (select count(*) from jsonb_object_keys(p_data))>30 then raise exception 'Response is too large' using errcode='23514'; end if;
 if exists(select 1 from jsonb_each(p_data) item where jsonb_typeof(item.value)='string' and char_length(item.value#>>'{}')>2000) then raise exception 'Response field is too long' using errcode='23514'; end if;
 if exists(
   select 1 from jsonb_object_keys(p_data) submitted(key)
   where not exists(select 1 from jsonb_array_elements(target_columns) column_definition where column_definition->>'key'=submitted.key)
 ) then raise exception 'Response contains an unknown field' using errcode='23514'; end if;
 if max_responses is not null and (select count(*) from public.club_custom_table_rows where table_id=target_table)>=max_responses then
   raise exception 'Form response limit reached' using errcode='23514';
 end if;
 insert into public.club_custom_table_rows(table_id,data,created_by)
 values(target_table,p_data,(select p.id from public.profiles p where p.id=auth.uid()))
 returning id into result_id;
 return result_id;
end $$;
revoke all on function public.get_public_custom_form(text),public.submit_public_custom_form(text,jsonb) from public;
grant execute on function public.get_public_custom_form(text),public.submit_public_custom_form(text,jsonb) to anon,authenticated;

commit;
