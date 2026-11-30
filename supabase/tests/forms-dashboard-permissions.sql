-- Run after forms-dashboard.sql on a test project.
begin;

do $$
begin
  if has_function_privilege('anon', 'public.form_access(uuid)', 'EXECUTE')
    or has_function_privilege('anon', 'public.form_collaborator_list(uuid)', 'EXECUTE')
    or has_function_privilege('anon', 'public.set_form_collaborator(uuid,text,text)', 'EXECUTE')
    or has_table_privilege('anon', 'public.club_custom_table_rows', 'SELECT') then
    raise exception 'Anonymous role can access private form management';
  end if;
  if not has_function_privilege('anon', 'public.submit_public_custom_form(text,jsonb)', 'EXECUTE') then
    raise exception 'Public submission endpoint is unavailable';
  end if;
  if has_table_privilege('authenticated', 'public.form_collaborators', 'INSERT')
    or has_column_privilege('authenticated', 'public.club_custom_tables', 'created_by', 'UPDATE')
    or has_column_privilege('authenticated', 'public.club_custom_tables', 'club_id', 'UPDATE')
    or has_column_privilege('authenticated', 'public.club_custom_form_links', 'table_id', 'UPDATE')
    or has_column_privilege('authenticated', 'public.club_custom_table_rows', 'table_id', 'UPDATE') then
    raise exception 'Authenticated role can bypass ownership and sharing checks';
  end if;
end;
$$;

rollback;
