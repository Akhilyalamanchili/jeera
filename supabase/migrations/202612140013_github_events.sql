alter table public.github_activity
  drop constraint if exists github_activity_kind_check;

alter table public.github_activity
  add constraint github_activity_kind_check
  check (kind in ('commit','pull_request','review','issue','commit_status','merge_queue'));
