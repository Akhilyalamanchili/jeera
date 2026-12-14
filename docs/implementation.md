# Implementation plan

1. Establish the App Router, Supabase session handling, the shared class workspace, invitation redemption, workspace roles, and profile policies.
2. Add team discovery, private rosters, join decisions, and direct invitations with transactional seat allocation.
3. Add project views, issue numbering and enforced parent types, Kanban, sprints, milestones, and issue activity.
4. Implement assignment targeting and submission history, mentor review, and record-based progress views.
5. Connect GitHub App authorization and installation, repository linking, and signed webhook ingestion.
6. Add in-app notifications, deadline reminders, deployment documentation, and workflow and RLS regression checks.

## Feature checklist

- [x] Private workspace invitations, email verification and password recovery routes, profiles, and protected roles.
- [x] Team discovery, team settings, capacity checks, join decisions, invitations, roster changes, and leadership transfer.
- [x] Project settings, project members, milestone and sprint management, issue hierarchy and breadcrumbs, backlog and list, and Kanban with keyboard-accessible status selection.
- [x] Personal delivery dashboard, contribution history, mentor drill-down, and record-based totals.
- [x] Assignment drafts, publishing, recipients, private files, versioned submissions, evaluation, revision requests, and grading.
- [x] GitHub App identity authorization and repository linking, authenticated and idempotent webhook ingestion, and commit, pull request, and review activity.
- [x] Notifications, unread state, deadline scheduling endpoint, and workspace announcements.
- [x] Marketing landing page, student self-serve signup, mentor portal, automatic shared-workspace membership, and a Vercel deployment path.
- [x] Local development seed, automated migration and authorization checks, and deployment documentation.
- [ ] Run the credentialed staging acceptance checks for live Supabase and GitHub.
