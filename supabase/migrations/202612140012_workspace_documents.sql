-- Workspace file uploads: student assignment files and mentor documents.

create table public.workspace_documents (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces on delete cascade,
 uploaded_by uuid not null default auth.uid() references public.profiles on delete cascade,
 kind text not null check(kind in ('assignment','document')),
 title text not null check(length(btrim(title)) between 1 and 200),
 notes text not null default '',
 path text not null unique,
 filename text not null check(length(btrim(filename)) between 1 and 240),
 mime_type text,
 size_bytes bigint check(size_bytes is null or size_bytes >= 0),
 created_at timestamptz not null default now()
);

create index workspace_documents_workspace_idx on public.workspace_documents(workspace_id, created_at desc);

alter table public.workspace_documents enable row level security;

create policy workspace_documents_read on public.workspace_documents for select to authenticated
 using(public.is_member(workspace_id));
create policy workspace_documents_insert on public.workspace_documents for insert to authenticated
 with check(
  uploaded_by=auth.uid()
  and public.is_member(workspace_id)
  and (kind='assignment' or public.is_mentor(workspace_id))
 );
create policy workspace_documents_delete on public.workspace_documents for delete to authenticated
 using(
  public.is_member(workspace_id)
  and (uploaded_by=auth.uid() or public.is_mentor(workspace_id))
 );

grant select,insert,delete on public.workspace_documents to authenticated;

create or replace function public.file_access(p text, writing boolean) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare folder text[]:=string_to_array(p,'/'); scope_id uuid;
begin
 if array_length(folder,1)<>4 or folder[2]!~'^[a-f0-9-]{36}$' then return false; end if;
 scope_id:=folder[2]::uuid;
 if writing then
  if folder[3] is distinct from auth.uid()::text then return false; end if;
  return case folder[1] when 'issue' then public.can_issue(scope_id)
   when 'submission' then public.target_owner(scope_id) when 'reference' then public.is_mentor(scope_id)
   when 'documents' then public.is_member(scope_id) else false end;
 end if;
 return exists(select 1 from public.issue_attachments where path=p and public.can_issue(issue_id))
 or exists(select 1 from public.submission_attachments where path=p and public.can_submission(submission_id))
 or exists(select 1 from public.assignment_attachments where path=p and public.can_assignment(assignment_id))
 or exists(select 1 from public.workspace_documents where path=p and public.is_member(workspace_id));
exception when invalid_text_representation then return false;
end $$;

create policy jeera_document_delete on storage.objects for delete to authenticated using(
 bucket_id='jeera-files'
 and split_part(name,'/',1)='documents'
 and split_part(name,'/',2) ~ '^[a-f0-9-]{36}$'
 and public.is_member(split_part(name,'/',2)::uuid)
 and (
  split_part(name,'/',3)=auth.uid()::text
  or public.is_mentor(split_part(name,'/',2)::uuid)
 )
);
