# JEERA

JEERA is Super30’s private engineering workspace. Use it to form teams, manage a project from Epic to Subtask, track delivery on a Kanban board, link GitHub development activity, and submit and evaluate cohort assignments.

## Local development

You need Node.js 22 or later. For local Supabase you also need Docker and the Supabase CLI. You can use a hosted Supabase project instead.

1. Run `npm ci`.
2. Run `supabase start` and `supabase db reset` for a local instance. Use `supabase status` to obtain its URL and keys. For a hosted project, link it with `supabase link --project-ref YOUR_PROJECT_REF` and run `supabase db push`.
3. Copy `.env.example` to `.env.local` and provide the Supabase URL, publishable key, and server-only service role key. Set `APP_URL` if you change the development origin.
4. Run `npm run dev` and open `http://localhost:3000`.
5. For a local sample cohort, set `JEERA_SEED_PASSWORD` in `.env.local` and run `npm run seed`. The script accepts loopback Supabase hosts and prints the three test account emails. Clear sample data with a local database reset.

## First mentor and student invitations

Register the mentor account and verify their email. Use the Supabase SQL Editor or an operator connection to bootstrap that verified account. Replace the email in this transaction.

```sql
begin;
insert into public.profiles(id,full_name)
select id,coalesce(raw_user_meta_data->>'full_name','')
from auth.users where lower(email)='mentor@example.org' and email_confirmed_at is not null
on conflict(id) do nothing;
insert into public.workspace_members(workspace_id,user_id,email,role)
select w.id,u.id,lower(u.email),'mentor'
from auth.users u cross join public.workspaces w
where w.slug='super30' and lower(u.email)='mentor@example.org' and u.email_confirmed_at is not null
on conflict(workspace_id,user_id) do update set role='mentor',active=true;
commit;
```

The mentor saves invitations under **Member Management** and shares the registration URL with invitees. Registration creates a Supabase Auth account. JEERA grants workspace access after the user verifies the invited email address and signs in. Mentors can suspend and restore student access from the same page.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

The tests apply every migration to embedded PostgreSQL and exercise role escalation prevention, project privacy, invitation redemption, membership decisions, hierarchy validation, issue updates, file access, submission versions, grading, and idempotent GitHub delivery. The harness supplies the small Auth and Storage schemas needed by the migrations. Hosted Supabase Auth, Storage, and Realtime and live GitHub delivery need credentialed integration checks.

## Documentation

- [Implementation plan and feature checklist](docs/implementation.md)
- [Database relationships and authorization](docs/database.md)
- [GitHub App setup](docs/github.md)
- [Deployment and acceptance checks](docs/deployment.md)
