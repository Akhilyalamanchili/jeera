-- Self-serve onboarding: every verified account can create its own workspace.
update public.workspaces set name='Workspace' where name='Super30';

create function public.create_workspace(workspace_name text) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  uid uuid := auth.uid();
  confirmed timestamptz;
  ws_name text := left(btrim(coalesce(workspace_name,'')),80);
  base_slug text;
  candidate text;
  suffix int := 0;
  existing uuid;
begin
  if uid is null then raise exception 'Not authenticated'; end if;
  select email_confirmed_at into confirmed from auth.users where id=uid;
  if confirmed is null then raise exception 'Verify your email address before creating a workspace'; end if;
  select workspace_id into existing from public.workspace_members
    where user_id=uid and active order by created_at limit 1;
  if existing is not null then return existing; end if;
  if length(ws_name) < 2 then raise exception 'Enter a workspace name'; end if;
  insert into public.profiles(id,full_name)
    select id,left(coalesce(raw_user_meta_data->>'full_name',''),120)
    from auth.users where id=uid
    on conflict(id) do nothing;
  base_slug := btrim(regexp_replace(lower(ws_name),'[^a-z0-9]+','-','g'),'-');
  if base_slug = '' then base_slug := 'workspace'; end if;
  base_slug := left(base_slug,50);
  candidate := base_slug;
  while exists(select 1 from public.workspaces w where w.slug=candidate) loop
    suffix := suffix + 1;
    candidate := base_slug || '-' || suffix::text;
  end loop;
  insert into public.workspaces(name,slug) values (ws_name,candidate) returning id into existing;
  insert into public.workspace_members(workspace_id,user_id,email,role)
    select existing,uid,lower(email),'mentor' from auth.users where id=uid;
  return existing;
end $$;
revoke execute on function public.create_workspace(text) from public,anon;
grant execute on function public.create_workspace(text) to authenticated;
