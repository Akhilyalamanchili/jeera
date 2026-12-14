create table public.assignments (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces,
 title text not null check(length(title) between 1 and 180), description text not null, instructions text not null,
 type text not null check(type in ('individual','team')), created_by uuid not null default auth.uid() references public.profiles,
 deadline timestamptz not null, max_marks numeric(8,2) not null check(max_marks>0),
 criteria text not null default '', requirements text not null default '',
 published_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.assignment_targets (
 id uuid primary key default gen_random_uuid(), assignment_id uuid not null references public.assignments on delete cascade,
 user_id uuid references public.profiles, team_id uuid references public.teams,
 started_at timestamptz, created_at timestamptz not null default now(),
 check(num_nonnulls(user_id,team_id)=1), unique(assignment_id,user_id), unique(assignment_id,team_id)
);
create index assignment_targets_user_idx on public.assignment_targets(user_id);
create index assignment_targets_team_idx on public.assignment_targets(team_id);
create table public.assignment_submissions (
 id uuid primary key default gen_random_uuid(), target_id uuid not null references public.assignment_targets,
 version int not null check(version>0), submitted_by uuid not null references public.profiles, response text not null default '',
 repository_url text, deployment_url text, notes text not null default '', created_at timestamptz not null default now(),
 unique(target_id,version)
);
create table public.assignment_evaluations (
 id uuid primary key default gen_random_uuid(), submission_id uuid not null references public.assignment_submissions,
 evaluator_id uuid not null references public.profiles, status text not null check(status in ('Under Review','Revision Requested','Evaluated')),
 marks numeric(8,2), feedback text not null default '', created_at timestamptz not null default now(),
 check((status='Evaluated')=(marks is not null))
);
create index evaluation_history_idx on public.assignment_evaluations(submission_id,created_at desc);
create table public.assignment_attachments (
 id uuid primary key default gen_random_uuid(), assignment_id uuid not null references public.assignments on delete cascade,
 path text not null unique, filename text not null, created_at timestamptz not null default now()
);
create table public.submission_attachments (
 id uuid primary key default gen_random_uuid(), submission_id uuid not null references public.assignment_submissions,
 path text not null unique, filename text not null, created_at timestamptz not null default now()
);
create function public.target_owner(t uuid,u uuid default auth.uid()) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.assignment_targets x join public.assignments a on a.id=x.assignment_id
 where x.id=t and a.published_at is not null and public.is_member(a.workspace_id,u) and
 (x.user_id=u or public.on_team(x.team_id,u)))
$$;
create function public.target_mentor(t uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.assignment_targets x join public.assignments a on a.id=x.assignment_id where x.id=t and public.is_mentor(a.workspace_id))
$$;
create function public.assignment_mentor(a uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.assignments where id=a and public.is_mentor(workspace_id))
$$;
create function public.can_assignment(a uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.assignment_mentor(a) or exists(select 1 from public.assignment_targets where assignment_id=a and public.target_owner(id))
$$;
create function public.can_submission(s uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.assignment_submissions where id=s and (public.target_owner(target_id) or public.target_mentor(target_id)))
$$;
create function public.create_assignment(w uuid, details jsonb, recipients uuid[], full_batch boolean, publish boolean, files jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare aid uuid; k text; x record; member_id uuid; f jsonb;
begin
 if not public.is_mentor(w) then raise exception 'Mentor access required'; end if;
 k:=details->>'type';
 insert into public.assignments(workspace_id,title,description,instructions,type,deadline,max_marks,criteria,requirements,published_at)
 values(w,details->>'title',details->>'description',details->>'instructions',k,(details->>'deadline')::timestamptz,
 (details->>'max_marks')::numeric,details->>'criteria',details->>'requirements',case when publish then now() end) returning id into aid;
 if k='team' then
  insert into public.assignment_targets(assignment_id,team_id) select aid,id from public.teams where workspace_id=w and (full_batch or id=any(recipients));
 else
  insert into public.assignment_targets(assignment_id,user_id)
  select aid,user_id from public.workspace_members where workspace_id=w and active and role='student' and (full_batch or user_id=any(recipients));
 end if;
 for f in select value from jsonb_array_elements(files) loop
  if split_part(f->>'path','/',1)<>'reference' or split_part(f->>'path','/',2)<>w::text or split_part(f->>'path','/',3)<>auth.uid()::text
   or not exists(select 1 from storage.objects where bucket_id='jeera-files' and name=f->>'path') then raise exception 'Invalid reference file'; end if;
  insert into public.assignment_attachments(assignment_id,path,filename) values(aid,f->>'path',f->>'filename');
 end loop;
 if publish then
  if not exists(select 1 from public.assignment_targets where assignment_id=aid) then raise exception 'Choose at least one assignment recipient'; end if;
  for x in select * from public.assignment_targets where assignment_id=aid loop
   for member_id in select x.user_id where x.user_id is not null union select user_id from public.team_members where team_id=x.team_id loop
    perform public.notify(w,member_id,'New assignment · '||(details->>'title'),'/assignments/'||aid);
   end loop;
  end loop;
 end if;
 return aid;
end $$;
create function public.publish_assignment(a uuid) returns void language plpgsql security definer set search_path='' as $$
declare item public.assignments; member_id uuid;
begin
 if not public.assignment_mentor(a) then raise exception 'Mentor access required'; end if;
 update public.assignments set published_at=now(),updated_at=now() where id=a and published_at is null returning * into item;
 if not found then raise exception 'Assignment has already been published'; end if;
 if not exists(select 1 from public.assignment_targets where assignment_id=a) then raise exception 'Choose recipients before publishing'; end if;
 for member_id in select user_id from public.assignment_targets where assignment_id=a and user_id is not null
  union select m.user_id from public.assignment_targets t join public.team_members m on m.team_id=t.team_id where t.assignment_id=a
 loop perform public.notify(item.workspace_id,member_id,'New assignment · '||item.title,'/assignments/'||a); end loop;
end $$;
create function public.start_assignment(t uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.target_owner(t) then raise exception 'Assignment access required'; end if;
 update public.assignment_targets set started_at=coalesce(started_at,now()) where id=t;
end $$;
create function public.submit_assignment(t uuid, content jsonb, files jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare target public.assignment_targets; item public.assignments; previous public.assignment_submissions; verdict text; sid uuid; f jsonb;
begin
 select * into target from public.assignment_targets where id=t for update;
 if not public.target_owner(t) then raise exception 'Assignment access required'; end if;
 select * into item from public.assignments where id=target.assignment_id;
 select * into previous from public.assignment_submissions where target_id=t order by version desc limit 1;
 if previous.id is not null then
  select status into verdict from public.assignment_evaluations where submission_id=previous.id order by created_at desc,id desc limit 1;
  if verdict is distinct from 'Revision Requested' then raise exception 'A revision request is required to resubmit'; end if;
 end if;
 if coalesce(length(trim(content->>'response')),0)=0 and coalesce(content->>'repository_url','')='' and coalesce(content->>'deployment_url','')='' and jsonb_array_length(files)=0 then
  raise exception 'Add a response, link, or file';
 end if;
 if coalesce(content->>'repository_url','') not in ('') and content->>'repository_url' !~ '^https://github[.]com/' then raise exception 'Invalid repository URL'; end if;
 if coalesce(content->>'deployment_url','') not in ('') and content->>'deployment_url' !~ '^https?://' then raise exception 'Invalid deployment URL'; end if;
 insert into public.assignment_submissions(target_id,version,submitted_by,response,repository_url,deployment_url,notes)
 values(t,coalesce(previous.version,0)+1,auth.uid(),content->>'response',nullif(content->>'repository_url',''),nullif(content->>'deployment_url',''),content->>'notes') returning id into sid;
 for f in select value from jsonb_array_elements(files) loop
  if split_part(f->>'path','/',1)<>'submission' or split_part(f->>'path','/',2)<>t::text or split_part(f->>'path','/',3)<>auth.uid()::text
   or not exists(select 1 from storage.objects where bucket_id='jeera-files' and name=f->>'path') then raise exception 'Invalid submission file'; end if;
  insert into public.submission_attachments(submission_id,path,filename) values(sid,f->>'path',f->>'filename');
 end loop;
 insert into public.activity_logs(workspace_id,actor_id,action,detail) values(item.workspace_id,auth.uid(),'assignment.submitted',item.title);
 return sid;
end $$;
create function public.review_assignment(s uuid, decision text, score numeric, comments text) returns void language plpgsql security definer set search_path='' as $$
declare sub public.assignment_submissions; target public.assignment_targets; item public.assignments; member_id uuid; latest text;
begin
 select * into sub from public.assignment_submissions where id=s;
 select * into target from public.assignment_targets where id=sub.target_id for update;
 if not public.target_mentor(target.id) then raise exception 'Mentor access required'; end if;
 select * into item from public.assignments where id=target.assignment_id;
 if sub.version<>(select max(version) from public.assignment_submissions where target_id=target.id) then raise exception 'Review the latest version'; end if;
 select status into latest from public.assignment_evaluations where submission_id=s order by created_at desc,id desc limit 1;
 if latest in ('Evaluated','Revision Requested') then raise exception 'This version has a final evaluation'; end if;
 if decision='Evaluated' and (score is null or score<0 or score>item.max_marks) then raise exception 'Marks exceed the allowed range'; end if;
 insert into public.assignment_evaluations(submission_id,evaluator_id,status,marks,feedback)
 values(s,auth.uid(),decision,case when decision='Evaluated' then score end,comments);
 for member_id in select target.user_id where target.user_id is not null union select user_id from public.team_members where team_id=target.team_id loop
  perform public.notify(item.workspace_id,member_id,decision||' · '||item.title,'/assignments/'||item.id);
 end loop;
end $$;

alter table public.assignments enable row level security;
alter table public.assignment_targets enable row level security;
alter table public.assignment_submissions enable row level security;
alter table public.assignment_evaluations enable row level security;
alter table public.assignment_attachments enable row level security;
alter table public.submission_attachments enable row level security;
create policy assignments_read on public.assignments for select to authenticated using(public.can_assignment(id));
create policy targets_read on public.assignment_targets for select to authenticated using(public.target_owner(id) or public.target_mentor(id));
create policy submissions_read on public.assignment_submissions for select to authenticated using(public.target_owner(target_id) or public.target_mentor(target_id));
create policy evaluations_read on public.assignment_evaluations for select to authenticated using(public.can_submission(submission_id));
create policy assignment_files_read on public.assignment_attachments for select to authenticated using(public.can_assignment(assignment_id));
create policy submission_files_read on public.submission_attachments for select to authenticated using(public.can_submission(submission_id));

insert into storage.buckets(id,name,public,file_size_limit) values('jeera-files','jeera-files',false,10485760);
create function public.file_access(p text,writing boolean) returns boolean language plpgsql stable security definer set search_path='' as $$
declare folder text[]:=string_to_array(p,'/'); scope_id uuid;
begin
 if array_length(folder,1)<>4 or folder[2]!~'^[a-f0-9-]{36}$' then return false; end if;
 scope_id:=folder[2]::uuid;
 if writing then
  if folder[3] is distinct from auth.uid()::text then return false; end if;
  return case folder[1] when 'issue' then public.can_issue(scope_id)
   when 'submission' then public.target_owner(scope_id) when 'reference' then public.is_mentor(scope_id) else false end;
 end if;
 return exists(select 1 from public.issue_attachments where path=p and public.can_issue(issue_id))
 or exists(select 1 from public.submission_attachments where path=p and public.can_submission(submission_id))
 or exists(select 1 from public.assignment_attachments where path=p and public.can_assignment(assignment_id));
exception when invalid_text_representation then return false;
end $$;
create policy jeera_file_insert on storage.objects for insert to authenticated with check(bucket_id='jeera-files' and public.file_access(name,true));
create policy jeera_file_read on storage.objects for select to authenticated using(bucket_id='jeera-files' and public.file_access(name,false));
create policy jeera_file_cleanup on storage.objects for delete to authenticated using(bucket_id='jeera-files' and public.file_access(name,true) and not public.file_access(name,false));

create function public.deadline_reminders() returns void language sql security definer set search_path='' as $$
 insert into public.notifications(workspace_id,user_id,title,href,dedupe_key)
 select p.workspace_id,i.assignee_id,i.issue_key||' is due soon','/issues/'||i.id,'issue:'||i.id||':'||i.due_on
 from public.issues i join public.projects p on p.id=i.project_id
 where i.assignee_id is not null and public.is_member(p.workspace_id,i.assignee_id) and i.status<>'Done' and i.due_on between current_date and current_date+1
 on conflict(user_id,dedupe_key) do nothing;
 insert into public.notifications(workspace_id,user_id,title,href,dedupe_key)
 select a.workspace_id,coalesce(t.user_id,m.user_id),a.title||' is due soon','/assignments/'||a.id,'assignment:'||a.id||':'||a.deadline
 from public.assignment_targets t join public.assignments a on a.id=t.assignment_id left join public.team_members m on t.team_id=m.team_id
 where a.published_at is not null and a.deadline between now() and now()+interval '24 hours'
 and public.is_member(a.workspace_id,coalesce(t.user_id,m.user_id))
 and not exists(select 1 from public.assignment_submissions s where s.target_id=t.id)
 on conflict(user_id,dedupe_key) do nothing
$$;
revoke execute on function public.deadline_reminders() from public,anon,authenticated;
grant execute on function public.deadline_reminders() to service_role;
