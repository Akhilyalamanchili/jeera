create type public.workspace_role as enum ('student','mentor','admin');
create type public.team_role as enum ('member','lead');
create type public.decision as enum ('pending','accepted','rejected','cancelled');
create type public.issue_type as enum ('epic','story','task','subtask');
create type public.issue_status as enum ('Backlog','To Do','In Progress','In Review','Blocked','Done');
create type public.priority as enum ('Lowest','Low','Medium','High','Critical');

create table public.workspaces (
 id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
 max_team_size int not null default 6 check (max_team_size between 3 and 30),
 story_points int[] not null default '{1,2,3,5,8,13}', created_at timestamptz not null default now()
);
insert into public.workspaces(id,name,slug) values ('00000000-0000-4000-8000-000000000030','Personal Workspace','workspace');
create table public.profiles (
 id uuid primary key references auth.users on delete cascade, full_name text not null default '',
 username text unique check (username ~ '^[a-zA-Z0-9_-]{3,30}$'), avatar_url text,
 bio text not null default '', skills text[] not null default '{}', interests text[] not null default '{}',
 github_username text, github_user_id bigint unique, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.workspace_members (
 workspace_id uuid references public.workspaces on delete cascade,
 user_id uuid references public.profiles on delete cascade, email text not null,
 role public.workspace_role not null default 'student', active boolean not null default true,
 created_at timestamptz not null default now(), primary key(workspace_id,user_id),
 unique(workspace_id,email)
);
create table public.invitations (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces on delete cascade,
 email text not null check (email = lower(email)), created_by uuid references public.profiles,
 expires_at timestamptz not null default now() + interval '7 days', redeemed_at timestamptz,
 created_at timestamptz not null default now(), unique(workspace_id,email)
);
create table public.announcements (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces,
 title text not null, body text not null, created_by uuid not null default auth.uid() references public.profiles,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create function public.is_member(w uuid, u uuid default auth.uid()) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.workspace_members where workspace_id=w and user_id=u and active)
$$;
create function public.is_mentor(w uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.workspace_members where workspace_id=w and user_id=auth.uid() and active and role in ('admin','mentor'))
$$;
create function public.shared_workspace(u uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.workspace_members where user_id=u and ((active and public.is_member(workspace_id)) or public.is_mentor(workspace_id)))
$$;
create function public.redeem_workspace_invites() returns void
language plpgsql security definer set search_path='' as $$
declare email_address text;
begin
 select lower(email) into email_address from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if email_address is null then return; end if;
 insert into public.profiles(id,full_name)
 select id,left(coalesce(raw_user_meta_data->>'full_name',''),120) from auth.users where id=auth.uid()
 on conflict(id) do nothing;
 with redeemed as (
  update public.invitations set redeemed_at=now()
  where email=email_address and redeemed_at is null and expires_at>now()
  returning workspace_id
 )
 insert into public.workspace_members(workspace_id,user_id,email)
 select workspace_id,auth.uid(),email_address from redeemed on conflict do nothing;
end $$;

create table public.teams (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces,
 name text not null, description text not null default '', tags text[] not null default '{}',
 skills text[] not null default '{}', capacity int not null default 6 check(capacity between 3 and 30),
 avatar_url text, published boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(workspace_id,name), unique(workspace_id,id)
);
create table public.team_members (
 workspace_id uuid not null, team_id uuid not null, user_id uuid not null references public.profiles,
 role public.team_role not null default 'member', created_at timestamptz not null default now(),
 primary key(team_id,user_id), unique(workspace_id,user_id),
 foreign key(workspace_id,team_id) references public.teams(workspace_id,id) on delete cascade,
 foreign key(workspace_id,user_id) references public.workspace_members
);
create table public.team_requests (
 team_id uuid references public.teams on delete cascade, user_id uuid references public.profiles,
 kind text check(kind in ('request','invitation')), status public.decision not null default 'pending',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(team_id,user_id,kind)
);
create table public.projects (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null, team_id uuid not null,
 key text not null check(key ~ '^[A-Z][A-Z0-9]{1,9}$'), name text not null, description text not null default '',
 lead_id uuid not null references public.profiles, status text not null default 'Planning' check(status in ('Planning','Active','On Hold','Completed','Archived')),
 starts_on date, due_on date, tags text[] not null default '{}',
 next_issue int not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(workspace_id,team_id) references public.teams(workspace_id,id),
 check(due_on is null or starts_on is null or due_on>=starts_on), unique(workspace_id,key)
);
create table public.project_members (
 project_id uuid references public.projects on delete cascade, user_id uuid references public.profiles,
 created_at timestamptz not null default now(), primary key(project_id,user_id)
);
create table public.project_milestones (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects on delete cascade,
 title text not null, due_on date not null, completed boolean not null default false, created_at timestamptz not null default now()
);
create table public.sprints (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects on delete cascade,
 name text not null, starts_on date not null, ends_on date not null check(ends_on>=starts_on),
 status text not null default 'Planned' check(status in ('Planned','Active','Completed')),
 created_at timestamptz not null default now(), unique(project_id,id)
);

create table public.issues (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects,
 number int not null, issue_key text not null, type public.issue_type not null,
 parent_id uuid, parent_type public.issue_type generated always as (
 case type when 'story' then 'epic'::public.issue_type when 'task' then 'story'::public.issue_type when 'subtask' then 'task'::public.issue_type end
 ) stored,
 title text not null check(length(title) between 1 and 180), description text not null default '',
 acceptance_criteria text not null default '', status public.issue_status not null default 'Backlog',
 priority public.priority not null default 'Medium', story_points int check(story_points is null or (type='story' and story_points>0)),
 effort_hours numeric(6,2) check(effort_hours>=0), labels text[] not null default '{}',
 reporter_id uuid not null default auth.uid() references public.profiles, assignee_id uuid references public.profiles,
 starts_on date, due_on date, completed_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(project_id,number), unique(project_id,id,type), unique(project_id,id),
 check((type='epic') = (parent_id is null)),
 foreign key(project_id,parent_id,parent_type) references public.issues(project_id,id,type)
);
create index issues_parent_idx on public.issues(parent_id);
create index issues_assignee_idx on public.issues(assignee_id);
create table public.sprint_issues (
 project_id uuid not null, sprint_id uuid not null, issue_id uuid not null,
 primary key(sprint_id,issue_id), foreign key(project_id,sprint_id) references public.sprints(project_id,id) on delete cascade,
 foreign key(project_id,issue_id) references public.issues(project_id,id) on delete cascade
);
create table public.issue_comments (
 id uuid primary key default gen_random_uuid(), issue_id uuid not null references public.issues on delete cascade,
 author_id uuid not null default auth.uid() references public.profiles,
 body text not null check(length(body) between 1 and 8000), created_at timestamptz not null default now()
);
create table public.issue_attachments (
 id uuid primary key default gen_random_uuid(), issue_id uuid not null references public.issues on delete cascade,
 path text not null unique, filename text not null, uploader_id uuid not null default auth.uid() references public.profiles,
 created_at timestamptz not null default now()
);
create table public.activity_logs (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces,
 team_id uuid references public.teams, project_id uuid references public.projects, issue_id uuid references public.issues,
 actor_id uuid references public.profiles, subject_id uuid references public.profiles, action text not null, detail text not null,
 created_at timestamptz not null default now()
);
create index activity_workspace_idx on public.activity_logs(workspace_id,created_at desc);
create table public.notifications (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces,
 user_id uuid not null references public.profiles, title text not null, href text not null,
 dedupe_key text, read_at timestamptz, created_at timestamptz not null default now(),
 unique(user_id,dedupe_key)
);
create index notifications_inbox_idx on public.notifications(user_id,created_at desc);

create function public.team_workspace(t uuid) returns uuid language sql stable security definer set search_path='' as $$
 select workspace_id from public.teams where id=t
$$;
create function public.on_team(t uuid, u uuid default auth.uid()) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.team_members where team_id=t and user_id=u and public.is_member(workspace_id,u))
$$;
create function public.manages_team(t uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.is_mentor(public.team_workspace(t)) or exists(select 1 from public.team_members where team_id=t and user_id=auth.uid() and role='lead' and public.is_member(workspace_id))
$$;
create function public.discover_team(t uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.teams where id=t and ((published and public.is_member(workspace_id)) or public.on_team(t) or public.is_mentor(workspace_id) or (public.is_member(workspace_id) and exists(select 1 from public.team_requests where team_id=t and user_id=auth.uid() and kind='invitation' and status='pending'))))
$$;
create function public.can_project(p uuid, u uuid default auth.uid()) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.projects where id=p and public.is_member(workspace_id,u) and
 (public.on_team(team_id,u) or exists(select 1 from public.project_members where project_id=p and user_id=u)
 or exists(select 1 from public.workspace_members where workspace_id=projects.workspace_id and user_id=u and active and role in ('mentor','admin'))))
$$;
create function public.manages_project(p uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.projects where id=p and public.manages_team(team_id))
$$;
create function public.can_issue(i uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.issues where id=i and public.can_project(project_id))
$$;
create function public.notify(w uuid,u uuid,t text,h text,k text default null) returns void language sql security definer set search_path='' as $$
 insert into public.notifications(workspace_id,user_id,title,href,dedupe_key)
 select w,u,t,h,k where public.is_member(w,u) on conflict(user_id,dedupe_key) do nothing
$$;
revoke execute on function public.notify(uuid,uuid,text,text,text) from public, anon, authenticated;

create function public.team_capacity() returns trigger language plpgsql security definer set search_path='' as $$
declare cap int;
begin
 select max_team_size into cap from public.workspaces where id=new.workspace_id;
 if new.capacity>cap or new.capacity<(select count(*) from public.team_members where team_id=new.id) then raise exception 'Team capacity is outside the allowed range'; end if;
 return new;
end $$;
create trigger team_capacity before insert or update of capacity on public.teams for each row execute function public.team_capacity();

create function public.create_team(w uuid,n text,d text,t text[],s text[],c int,a text,p boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare team uuid;
begin
 if not public.is_member(w) then raise exception 'Workspace access required'; end if;
 insert into public.teams(workspace_id,name,description,tags,skills,capacity,avatar_url,published)
 values(w,n,d,t,s,c,a,p) returning id into team;
 insert into public.team_members values(w,team,auth.uid(),'lead',now());
 insert into public.activity_logs(workspace_id,team_id,actor_id,action,detail) values(w,team,auth.uid(),'team.created',n);
 return team;
end $$;

create function public.team_request(t uuid,u uuid,k text) returns void language plpgsql security definer set search_path='' as $$
declare w uuid; cap int;
begin
 select workspace_id,capacity into w,cap from public.teams where id=t for update;
 if not coalesce(public.is_member(w,u),false) or exists(select 1 from public.team_members where workspace_id=w and user_id=u) then raise exception 'Student is unavailable'; end if;
 if k='request' then
  if u<>auth.uid() or not public.discover_team(t) then raise exception 'Team access required'; end if;
 elsif k='invitation' then
  if not public.manages_team(t) then raise exception 'Team lead access required'; end if;
 else raise exception 'Invalid request type'; end if;
 if (select count(*) from public.team_members where team_id=t)>=cap then raise exception 'Team is full'; end if;
 insert into public.team_requests(team_id,user_id,kind) values(t,u,k);
 if k='invitation' then perform public.notify(w,u,'You have a team invitation','/teams/'||t); end if;
end $$;
create function public.resolve_team_request(t uuid,u uuid,k text,d public.decision) returns void language plpgsql security definer set search_path='' as $$
declare w uuid; cap int;
begin
 select workspace_id,capacity into w,cap from public.teams where id=t for update;
 if not public.is_member(w) or d not in ('accepted','rejected') or
 not ((k='request' and public.manages_team(t)) or (k='invitation' and u=auth.uid())) then raise exception 'Request access required'; end if;
 if d='accepted' and ((select count(*) from public.team_members where team_id=t)>=cap or not public.is_member(w,u)) then raise exception 'No available seat'; end if;
 update public.team_requests set status=d,updated_at=now() where team_id=t and user_id=u and kind=k and status='pending';
 if not found then raise exception 'Request is no longer pending'; end if;
 if d='accepted' then
  insert into public.team_members values(w,t,u,'member',now());
  update public.team_requests set status='cancelled',updated_at=now() where user_id=u and status='pending' and public.team_workspace(team_id)=w;
  insert into public.activity_logs(workspace_id,team_id,actor_id,action,detail) values(w,t,u,'team.joined','Joined the team');
 end if;
 perform public.notify(w,u,'Team '||k||' '||d,'/teams/'||t);
end $$;
create function public.remove_team_member(t uuid,u uuid) returns void language plpgsql security definer set search_path='' as $$
declare w uuid;
begin
 w:=public.team_workspace(t);
 if not public.is_member(w) or not (u=auth.uid() or public.manages_team(t)) then raise exception 'Team access required'; end if;
 delete from public.team_members where team_id=t and user_id=u and role='member';
 if not found then raise exception 'Only regular team members can leave or be removed'; end if;
 insert into public.activity_logs(workspace_id,team_id,actor_id,action,detail) values(w,t,u,'team.left','Left the team');
end $$;

create function public.guard_issue() returns trigger language plpgsql security definer set search_path='' as $$
declare p public.projects; ws_points int[];
begin
 if tg_op='INSERT' then
  if not public.can_project(new.project_id) or (new.type in ('epic','story') and not public.manages_project(new.project_id)) or new.reporter_id<>auth.uid() then raise exception 'Issue creation forbidden'; end if;
  update public.projects set next_issue=next_issue+1 where id=new.project_id returning * into p;
  new.number:=p.next_issue; new.issue_key:=p.key||'-'||new.number;
  if new.assignee_id is not null and new.assignee_id<>auth.uid() and not public.manages_project(p.id) then raise exception 'Only leads can assign other members'; end if;
 else
  select * into p from public.projects where id=new.project_id;
  if (new.id,new.project_id,new.number,new.issue_key,new.type,new.reporter_id,new.created_at) is distinct from
     (old.id,old.project_id,old.number,old.issue_key,old.type,old.reporter_id,old.created_at) then raise exception 'Issue identity is immutable'; end if;
  if not public.manages_project(p.id) and (
     old.assignee_id is distinct from auth.uid() or (to_jsonb(new)-'status'-'updated_at'-'parent_type'-'completed_at') is distinct from (to_jsonb(old)-'status'-'updated_at'-'parent_type'-'completed_at')
  ) then raise exception 'Only the assignee can move this issue'; end if;
 end if;
 if new.assignee_id is not null and not public.can_project(p.id,new.assignee_id) then raise exception 'Assignee lacks project access'; end if;
 select story_points into ws_points from public.workspaces where id=p.workspace_id;
 if new.story_points is not null and not(new.story_points=any(ws_points)) then raise exception 'Invalid story points'; end if;
 if new.status='Done' then
  if tg_op='UPDATE' and old.status='Done' then new.completed_at:=old.completed_at; else new.completed_at:=now(); end if;
 else new.completed_at:=null; end if;
 new.updated_at:=now();
 return new;
end $$;
create trigger guard_issue before insert or update on public.issues for each row execute function public.guard_issue();

create function public.record_issue() returns trigger language plpgsql security definer set search_path='' as $$
declare p public.projects; verb text; assignee uuid;
begin
 if tg_table_name='issue_comments' then
  select * into p from public.projects where id=(select project_id from public.issues where id=new.issue_id);
  insert into public.activity_logs(workspace_id,team_id,project_id,issue_id,actor_id,action,detail)
  values(p.workspace_id,p.team_id,p.id,new.issue_id,auth.uid(),'comment.added','Added a comment');
  for assignee in select id from public.profiles where lower(username) in
   (select lower((regexp_matches(new.body,'@([a-zA-Z0-9_-]+)','g'))[1])) and public.can_project(p.id,id)
  loop perform public.notify(p.workspace_id,assignee,'You were mentioned in a comment','/issues/'||new.issue_id); end loop;
  return new;
 end if;
 select * into p from public.projects where id=new.project_id;
 if tg_op='INSERT' then verb:='issue.created';
 elsif new.status is distinct from old.status then verb:=case when new.status='Done' then 'issue.completed' else 'issue.moved' end;
 else verb:='issue.updated'; end if;
 insert into public.activity_logs(workspace_id,team_id,project_id,issue_id,actor_id,action,detail)
 values(p.workspace_id,p.team_id,p.id,new.id,auth.uid(),verb,new.issue_key||' · '||new.status);
 if new.assignee_id is not null and (tg_op='INSERT' or new.assignee_id is distinct from old.assignee_id) then
  perform public.notify(p.workspace_id,new.assignee_id,'Assigned to '||new.issue_key,'/issues/'||new.id);
  insert into public.activity_logs(workspace_id,team_id,project_id,issue_id,actor_id,subject_id,action,detail)
  values(p.workspace_id,p.team_id,p.id,new.id,auth.uid(),new.assignee_id,'issue.assigned',new.issue_key||' assigned');
 end if;
 return new;
end $$;
create trigger record_issue after insert or update on public.issues for each row execute function public.record_issue();
create trigger record_comment after insert on public.issue_comments for each row execute function public.record_issue();

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
alter table public.announcements enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_requests enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_milestones enable row level security;
alter table public.sprints enable row level security;
alter table public.sprint_issues enable row level security;
alter table public.issues enable row level security;
alter table public.issue_comments enable row level security;
alter table public.issue_attachments enable row level security;
alter table public.activity_logs enable row level security;
alter table public.notifications enable row level security;

create policy workspace_read on public.workspaces for select to authenticated using(public.is_member(id));
create policy workspace_manage on public.workspaces for update to authenticated using(public.is_mentor(id)) with check(public.is_mentor(id));
create policy profile_read on public.profiles for select to authenticated using(id=auth.uid() or public.shared_workspace(id));
create policy profile_update on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy workspace_member_read on public.workspace_members for select to authenticated using(user_id=auth.uid() or public.is_mentor(workspace_id));
create policy workspace_member_manage on public.workspace_members for update to authenticated using(public.is_mentor(workspace_id) and role='student') with check(public.is_mentor(workspace_id) and role='student');
create policy invite_manage on public.invitations for all to authenticated using(public.is_mentor(workspace_id)) with check(public.is_mentor(workspace_id));
create policy announcements_read on public.announcements for select to authenticated using(public.is_member(workspace_id));
create policy announcements_manage on public.announcements for all to authenticated using(public.is_mentor(workspace_id)) with check(public.is_mentor(workspace_id));
create policy teams_read on public.teams for select to authenticated using(public.discover_team(id));
create policy teams_update on public.teams for update to authenticated using(public.manages_team(id)) with check(public.manages_team(id));
create policy roster_read on public.team_members for select to authenticated using(public.discover_team(team_id));
create policy request_read on public.team_requests for select to authenticated using(public.is_member(public.team_workspace(team_id)) and (user_id=auth.uid() or public.manages_team(team_id)));
create policy projects_read on public.projects for select to authenticated using(public.on_team(team_id) or public.is_mentor(workspace_id) or public.can_project(id));
create policy projects_insert on public.projects for insert to authenticated with check(public.manages_team(team_id) and public.is_member(workspace_id,lead_id));
create policy projects_update on public.projects for update to authenticated using(public.manages_team(team_id)) with check(public.manages_team(team_id) and public.is_member(workspace_id,lead_id));
create policy project_members_read on public.project_members for select to authenticated using(public.can_project(project_id));
create policy project_members_manage on public.project_members for all to authenticated using(public.manages_project(project_id)) with check(public.manages_project(project_id) and exists(select 1 from public.projects p where p.id=project_id and public.is_member(p.workspace_id,user_id)));
create policy milestones_read on public.project_milestones for select to authenticated using(public.can_project(project_id));
create policy milestones_manage on public.project_milestones for all to authenticated using(public.manages_project(project_id)) with check(public.manages_project(project_id));
create policy sprints_read on public.sprints for select to authenticated using(public.can_project(project_id));
create policy sprints_manage on public.sprints for all to authenticated using(public.manages_project(project_id)) with check(public.manages_project(project_id));
create policy sprint_items_read on public.sprint_issues for select to authenticated using(public.can_project(project_id));
create policy sprint_items_manage on public.sprint_issues for all to authenticated using(public.manages_project(project_id)) with check(public.manages_project(project_id));
create policy issues_read on public.issues for select to authenticated using(public.can_project(project_id));
create policy issues_insert on public.issues for insert to authenticated with check(public.can_project(project_id));
create policy issues_update on public.issues for update to authenticated using(public.manages_project(project_id) or (assignee_id=auth.uid() and public.can_project(project_id))) with check(public.can_project(project_id));
create policy comments_read on public.issue_comments for select to authenticated using(public.can_issue(issue_id));
create policy comments_add on public.issue_comments for insert to authenticated with check(author_id=auth.uid() and public.can_issue(issue_id));
create policy issue_files_read on public.issue_attachments for select to authenticated using(public.can_issue(issue_id));
create policy issue_files_add on public.issue_attachments for insert to authenticated with check(uploader_id=auth.uid() and public.can_issue(issue_id) and split_part(path,'/',1)='issue' and split_part(path,'/',2)=issue_id::text and split_part(path,'/',3)=auth.uid()::text);
create policy activity_read on public.activity_logs for select to authenticated using(public.is_mentor(workspace_id) or
 (project_id is not null and public.can_project(project_id)) or
 (project_id is null and team_id is not null and public.on_team(team_id)) or (actor_id=auth.uid() and public.is_member(workspace_id)));
create policy notifications_read on public.notifications for select to authenticated using(user_id=auth.uid() and public.is_member(workspace_id));
create policy notifications_update on public.notifications for update to authenticated using(user_id=auth.uid() and public.is_member(workspace_id));
revoke update on public.profiles,public.workspace_members,public.notifications,public.teams,public.projects,public.workspaces from authenticated,anon;
grant update(full_name,username,avatar_url,bio,skills,interests,updated_at) on public.profiles to authenticated;
grant update(active) on public.workspace_members to authenticated;
grant update(read_at) on public.notifications to authenticated;
grant update(name,description,tags,skills,capacity,avatar_url,published,updated_at) on public.teams to authenticated;
grant update(name,description,lead_id,status,starts_on,due_on,tags,updated_at) on public.projects to authenticated;
grant update(name,max_team_size,story_points) on public.workspaces to authenticated;
alter publication supabase_realtime add table public.notifications;
