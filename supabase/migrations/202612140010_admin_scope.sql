-- Keep personal projects private and reserve team membership for students.

create or replace function public.can_project(p uuid, u uuid default auth.uid()) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from public.projects pr
  where pr.id=p
    and public.is_member(pr.workspace_id,u)
    and (
      pr.lead_id=u
      or public.on_team(pr.team_id,u)
      or exists(select 1 from public.project_members pm where pm.project_id=pr.id and pm.user_id=u)
      or (
        pr.team_id is not null
        and exists(
          select 1 from public.workspace_members wm
          where wm.workspace_id=pr.workspace_id and wm.user_id=u and wm.active and wm.role in ('mentor','admin')
        )
      )
    )
 )
$$;

create or replace function public.manages_project(p uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from public.projects pr
  where pr.id=p and (
    (pr.team_id is not null and public.manages_team(pr.team_id))
    or (pr.team_id is null and pr.lead_id=auth.uid() and public.is_member(pr.workspace_id))
  )
 )
$$;

drop policy if exists projects_read on public.projects;
create policy projects_read on public.projects for select to authenticated using(
 (lead_id=auth.uid() and public.is_member(workspace_id))
 or public.on_team(team_id)
 or (team_id is not null and public.is_mentor(workspace_id))
 or public.can_project(id)
);

drop policy if exists projects_insert on public.projects;
create policy projects_insert on public.projects for insert to authenticated with check(
 public.is_member(workspace_id,lead_id) and
 (
  (team_id is null and lead_id=auth.uid())
  or (public.manages_team(team_id) and public.on_team(team_id,lead_id))
 )
);

drop policy if exists projects_update on public.projects;
create policy projects_update on public.projects for update to authenticated
 using(
  (team_id is null and lead_id=auth.uid() and public.is_member(workspace_id))
  or public.manages_team(team_id)
 )
 with check(
  public.is_member(workspace_id,lead_id) and
  (
   (team_id is null and lead_id=auth.uid() and public.is_member(workspace_id))
   or (public.manages_team(team_id) and public.on_team(team_id,lead_id))
  )
 );

drop policy if exists activity_read on public.activity_logs;
create policy activity_read on public.activity_logs for select to authenticated using(
 (project_id is not null and public.can_project(project_id))
 or (project_id is null and team_id is not null and (public.on_team(team_id) or public.is_mentor(workspace_id)))
 or (project_id is null and team_id is null and public.is_mentor(workspace_id))
 or (actor_id=auth.uid() and public.is_member(workspace_id))
);

create or replace function public.create_team(w uuid,n text,d text,t text[],s text[],c int,a text,p boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare team uuid;
begin
 if not exists(
  select 1 from public.workspace_members
  where workspace_id=w and user_id=auth.uid() and active and role='student'
 ) then raise exception 'Only students can create teams'; end if;
 if exists(select 1 from public.team_members where workspace_id=w and user_id=auth.uid()) then
  raise exception 'You already belong to a team';
 end if;
 insert into public.teams(workspace_id,name,description,tags,skills,capacity,avatar_url,published)
 values(w,n,d,t,s,c,a,p) returning id into team;
 insert into public.team_members values(w,team,auth.uid(),'lead',now());
 insert into public.activity_logs(workspace_id,team_id,actor_id,action,detail) values(w,team,auth.uid(),'team.created',n);
 return team;
end $$;

create or replace function public.team_request(t uuid,u uuid,k text) returns void language plpgsql security definer set search_path='' as $$
declare w uuid; cap int;
begin
 select workspace_id,capacity into w,cap from public.teams where id=t for update;
 if not exists(
  select 1 from public.workspace_members
  where workspace_id=w and user_id=u and active and role='student'
 ) then raise exception 'Only students can join teams'; end if;
 if exists(select 1 from public.team_members where workspace_id=w and user_id=u) then
  raise exception 'Student already belongs to a team';
 end if;
 if k='request' then
  if u<>auth.uid() or not public.discover_team(t) then raise exception 'Team access required'; end if;
 elsif k='invitation' then
  if not public.manages_team(t) then raise exception 'Team lead access required'; end if;
 else raise exception 'Invalid request type'; end if;
 if (select count(*) from public.team_members where team_id=t)>=cap then raise exception 'Team is full'; end if;
 insert into public.team_requests(team_id,user_id,kind) values(t,u,k);
 if k='invitation' then perform public.notify(w,u,'You have a team invitation','/teams/'||t); end if;
end $$;

create or replace function public.resolve_team_request(t uuid,u uuid,k text,d public.decision) returns void language plpgsql security definer set search_path='' as $$
declare w uuid; cap int;
begin
 select workspace_id,capacity into w,cap from public.teams where id=t for update;
 if not public.is_member(w) or d not in ('accepted','rejected') or
 not ((k='request' and public.manages_team(t)) or (k='invitation' and u=auth.uid())) then raise exception 'Request access required'; end if;
 if d='accepted' and (
  (select count(*) from public.team_members where team_id=t)>=cap
  or not exists(
   select 1 from public.workspace_members
   where workspace_id=w and user_id=u and active and role='student'
  )
  or exists(select 1 from public.team_members where workspace_id=w and user_id=u)
 ) then raise exception 'No available seat'; end if;
 update public.team_requests set status=d,updated_at=now() where team_id=t and user_id=u and kind=k and status='pending';
 if not found then raise exception 'Request is no longer pending'; end if;
 if d='accepted' then
  insert into public.team_members values(w,t,u,'member',now());
  update public.team_requests set status='cancelled',updated_at=now() where user_id=u and status='pending' and public.team_workspace(team_id)=w;
  insert into public.activity_logs(workspace_id,team_id,actor_id,action,detail) values(w,t,u,'team.joined','Joined the team');
 end if;
 perform public.notify(w,u,'Team '||k||' '||d,'/teams/'||t);
end $$;

-- Remove non-student memberships that older rules allowed, then repair team leads.
delete from public.team_members tm
using public.workspace_members wm
where wm.workspace_id=tm.workspace_id
  and wm.user_id=tm.user_id
  and wm.role<>'student';

delete from public.team_requests tr
using public.teams t, public.workspace_members wm
where tr.team_id=t.id
  and wm.workspace_id=t.workspace_id
  and wm.user_id=tr.user_id
  and wm.role<>'student';

update public.team_members tm
set role='lead'
where tm.role='member'
  and not exists(
    select 1 from public.team_members l
    where l.team_id=tm.team_id and l.role='lead'
  )
  and tm.user_id=(
    select x.user_id from public.team_members x
    where x.team_id=tm.team_id
    order by x.created_at, x.user_id
    limit 1
  );
