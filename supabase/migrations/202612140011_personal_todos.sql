create table public.personal_todos (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces on delete cascade,
 user_id uuid not null default auth.uid() references public.profiles on delete cascade,
 title text not null check(length(btrim(title)) between 1 and 240),
 completed boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create index personal_todos_owner_idx on public.personal_todos(workspace_id,user_id,completed,created_at desc);

alter table public.personal_todos enable row level security;

create policy personal_todos_read on public.personal_todos for select to authenticated
 using(user_id=auth.uid() and public.is_member(workspace_id));
create policy personal_todos_insert on public.personal_todos for insert to authenticated
 with check(user_id=auth.uid() and public.is_member(workspace_id));
create policy personal_todos_update on public.personal_todos for update to authenticated
 using(user_id=auth.uid() and public.is_member(workspace_id))
 with check(user_id=auth.uid() and public.is_member(workspace_id));
create policy personal_todos_delete on public.personal_todos for delete to authenticated
 using(user_id=auth.uid() and public.is_member(workspace_id));

grant select,insert,update,delete on public.personal_todos to authenticated;
