-- Keep API privileges explicit, including on projects where automatic grants are disabled.
grant usage on schema public to authenticated,service_role;
grant select on public.workspaces,public.profiles,public.workspace_members,public.invitations,
 public.announcements,public.teams,public.team_members,public.team_requests,public.projects,public.project_members,
 public.project_milestones,public.sprints,public.sprint_issues,public.issues,public.issue_comments,public.issue_attachments,
 public.activity_logs,public.notifications,public.assignments,public.assignment_targets,public.assignment_submissions,
 public.assignment_evaluations,public.assignment_attachments,public.submission_attachments,
 public.github_repositories,public.github_activity to authenticated;
grant insert,update,delete on public.invitations,public.announcements,public.project_members,
 public.project_milestones,public.sprints,public.sprint_issues to authenticated;
grant insert on public.projects,public.issues,public.issue_comments,public.issue_attachments to authenticated;
grant update on public.issues to authenticated;
grant select,insert,update on public.profiles,public.workspace_members to service_role;

alter table public.teams add constraint teams_nonempty_name check(length(trim(name)) between 1 and 180);
alter table public.projects add constraint projects_nonempty_name check(length(trim(name)) between 1 and 180);
alter table public.issues add constraint issue_date_order check(due_on is null or starts_on is null or starts_on<=due_on);

create function public.transfer_team_lead(t uuid,u uuid) returns void
language plpgsql security definer set search_path='' as $$
declare previous_lead uuid; w uuid;
begin
 select workspace_id into w from public.teams where id=t for update;
 if not public.manages_team(t) or not public.on_team(t,u) then raise exception 'Choose an active team member'; end if;
 select user_id into previous_lead from public.team_members where team_id=t and role='lead';
 if previous_lead=u then return; end if;
 update public.team_members set role='member' where team_id=t and user_id=previous_lead;
 update public.team_members set role='lead' where team_id=t and user_id=u;
 perform public.notify(w,u,'You are now the team lead','/teams/'||t);
 insert into public.activity_logs(workspace_id,team_id,actor_id,action,detail)
 values(w,t,auth.uid(),'team.lead_transferred','Transferred team leadership');
end $$;
create unique index one_team_lead_idx on public.team_members(team_id) where role='lead';

revoke execute on function public.transfer_team_lead(uuid,uuid) from public,anon;
grant execute on function public.transfer_team_lead(uuid,uuid) to authenticated;
