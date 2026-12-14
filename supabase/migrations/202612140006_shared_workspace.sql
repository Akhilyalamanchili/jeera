-- Single shared workspace: verified signups join automatically.
drop function if exists public.create_workspace(text);

create function public.join_shared_workspace() returns uuid
language plpgsql security definer set search_path='' as $$
declare
  uid uuid := auth.uid();
  verified timestamptz;
  ws uuid;
  existing uuid;
  has_members boolean;
begin
  if uid is null then raise exception 'Not authenticated'; end if;
  select email_confirmed_at into verified from auth.users where id=uid;
  if verified is null then raise exception 'Verify your email address first'; end if;
  insert into public.profiles(id,full_name)
    select id,left(coalesce(raw_user_meta_data->>'full_name',''),120)
    from auth.users where id=uid
    on conflict(id) do nothing;
  select workspace_id into existing from public.workspace_members
    where user_id=uid order by created_at limit 1;
  if existing is not null then return existing; end if;
  select id into ws from public.workspaces w
    order by (select count(*) from public.workspace_members m
              where m.workspace_id=w.id and m.active) desc,
             w.created_at
    limit 1;
  if ws is null then
    insert into public.workspaces(name,slug) values ('Workspace','workspace')
    returning id into ws;
  end if;
  select exists(select 1 from public.workspace_members where workspace_id=ws)
    into has_members;
  insert into public.workspace_members(workspace_id,user_id,email,role)
    select ws,uid,lower(email),
      case when has_members then 'student'::public.workspace_role
           else 'mentor'::public.workspace_role end
    from auth.users where id=uid;
  return ws;
end $$;
revoke execute on function public.join_shared_workspace() from public,anon;
grant execute on function public.join_shared_workspace() to authenticated;
