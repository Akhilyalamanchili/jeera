create table public.github_installations (
 id bigint primary key, account_login text not null, active boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.github_repositories (
 id bigint primary key, installation_id bigint not null references public.github_installations,
 project_id uuid not null references public.projects, full_name text not null, html_url text not null,
 default_branch text, private boolean not null, active boolean not null default true,
 linked_at timestamptz not null default now()
);
create index github_repository_project_idx on public.github_repositories(project_id);
create table public.github_webhook_events (
 delivery text primary key, event text not null, received_at timestamptz not null default now()
);
create table public.github_activity (
 repository_id bigint references public.github_repositories on delete cascade, kind text check(kind in ('commit','pull_request','review')),
 external_id text, issue_id uuid references public.issues, actor_login text, title text not null,
 url text not null, state text, occurred_at timestamptz not null,
 primary key(repository_id,kind,external_id)
);
create index github_activity_date_idx on public.github_activity(repository_id,occurred_at desc);
alter table public.github_installations enable row level security;
alter table public.github_repositories enable row level security;
alter table public.github_webhook_events enable row level security;
alter table public.github_activity enable row level security;
create policy github_repos_read on public.github_repositories for select to authenticated using(public.can_project(project_id));
create policy github_activity_read on public.github_activity for select to authenticated using(
 exists(select 1 from public.github_repositories r where r.id=repository_id and public.can_project(project_id))
);
create function public.link_github_repo(p uuid,installation jsonb,repo jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare rid bigint:=(repo->>'id')::bigint; iid bigint:=(installation->>'id')::bigint;
begin
 insert into public.github_installations(id,account_login) values(iid,installation->>'account')
 on conflict(id) do update set account_login=excluded.account_login,active=true;
 insert into public.github_repositories(id,installation_id,project_id,full_name,html_url,default_branch,private)
 values(rid,iid,p,repo->>'full_name',repo->>'html_url',repo->>'default_branch',(repo->>'private')::boolean)
 on conflict(id) do update set installation_id=excluded.installation_id,full_name=excluded.full_name,
 html_url=excluded.html_url,default_branch=excluded.default_branch,private=excluded.private,active=true
 where github_repositories.project_id=p;
 if not found then raise exception 'Repository is already linked to another project'; end if;
end $$;
create function public.ingest_github(delivery_id text,event_name text,iid bigint,rid bigint,events jsonb,installation_active boolean,removed_repos bigint[], revoked_user bigint default null) returns void
language plpgsql security definer set search_path='' as $$
declare repo public.github_repositories; p public.projects; ev jsonb; matched public.issues; profile uuid; changed int;
begin
 insert into public.github_webhook_events(delivery,event) values(delivery_id,event_name) on conflict do nothing;
 if not found then return; end if;
 if revoked_user is not null then
  update public.profiles set github_user_id=null,github_username=null where github_user_id=revoked_user;
 end if;
 if installation_active is not null then
  update public.github_installations set active=installation_active where id=iid;
  if not installation_active then update public.github_repositories set active=false where installation_id=iid; end if;
 end if;
 update public.github_repositories set active=false where installation_id=iid and id=any(removed_repos);
 select * into repo from public.github_repositories where id=rid and installation_id=iid and active;
 if not found then return; end if;
 select * into p from public.projects where id=repo.project_id;
 for ev in select value from jsonb_array_elements(events) loop
  select * into matched from public.issues where project_id=p.id and issue_key in (select jsonb_array_elements_text(ev->'keys'))
   order by number limit 1;
  insert into public.github_activity(repository_id,kind,external_id,issue_id,actor_login,title,url,state,occurred_at)
  values(rid,ev->>'kind',ev->>'id',matched.id,ev->>'actor',ev->>'title',ev->>'url',ev->>'state',(ev->>'date')::timestamptz)
  on conflict(repository_id,kind,external_id) do update set issue_id=coalesce(excluded.issue_id,github_activity.issue_id),title=excluded.title,state=excluded.state,occurred_at=excluded.occurred_at
   where github_activity.occurred_at<=excluded.occurred_at and (github_activity.issue_id,github_activity.title,github_activity.state) is distinct from (coalesce(excluded.issue_id,github_activity.issue_id),excluded.title,excluded.state);
  get diagnostics changed=row_count;
  if changed>0 then
   select id into profile from public.profiles where lower(github_username)=lower(ev->>'actor') and github_user_id is not null and public.can_project(p.id,id) limit 1;
   insert into public.activity_logs(workspace_id,team_id,project_id,issue_id,actor_id,action,detail,created_at)
   values(p.workspace_id,p.team_id,p.id,matched.id,profile,'github.'||(ev->>'kind')||case when ev->>'state' is null then '' else '.'||lower(ev->>'state') end,ev->>'title',(ev->>'date')::timestamptz);
   if matched.assignee_id is not null and ev->>'kind'='pull_request' then
    perform public.notify(p.workspace_id,matched.assignee_id,'Pull request linked to '||matched.issue_key,'/issues/'||matched.id,'github:'||rid||':'||(ev->>'id')||':'||matched.id);
   end if;
  end if;
 end loop;
end $$;
revoke execute on function public.ingest_github(text,text,bigint,bigint,jsonb,boolean,bigint[],bigint), public.link_github_repo(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.ingest_github(text,text,bigint,bigint,jsonb,boolean,bigint[],bigint), public.link_github_repo(uuid,jsonb,jsonb) to service_role;
