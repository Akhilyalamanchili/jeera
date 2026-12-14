-- Personal projects live in the personal workspace (team_id is null).
alter table public.projects alter column team_id drop not null;

create or replace function public.can_project(p uuid, u uuid default auth.uid()) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.projects where id=p and public.is_member(workspace_id,u) and
 (lead_id=u or public.on_team(team_id,u) or exists(select 1 from public.project_members where project_id=p and user_id=u)
 or exists(select 1 from public.workspace_members where workspace_id=projects.workspace_id and user_id=u and active and role in ('mentor','admin'))))
$$;

create or replace function public.manages_project(p uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.projects where id=p and
 ((team_id is not null and public.manages_team(team_id)) or (team_id is null and (lead_id=auth.uid() or public.is_mentor(workspace_id)))))
$$;

drop policy if exists projects_read on public.projects;
create policy projects_read on public.projects for select to authenticated using(
 (lead_id=auth.uid() and public.is_member(workspace_id)) or public.on_team(team_id) or public.is_mentor(workspace_id) or public.can_project(id)
);

drop policy if exists projects_insert on public.projects;
create policy projects_insert on public.projects for insert to authenticated with check(
 public.is_member(workspace_id,lead_id) and
 ((team_id is null and lead_id=auth.uid()) or public.manages_team(team_id))
);

drop policy if exists projects_update on public.projects;
create policy projects_update on public.projects for update to authenticated
 using((team_id is null and (lead_id=auth.uid() or public.is_mentor(workspace_id))) or public.manages_team(team_id))
 with check(
  public.is_member(workspace_id,lead_id) and
  ((team_id is null and (lead_id=auth.uid() or public.is_mentor(workspace_id))) or public.manages_team(team_id))
 );
