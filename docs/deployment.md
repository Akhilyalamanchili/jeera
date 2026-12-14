# Deployment and acceptance checks

Deploy the Next.js server on a Node.js 22+ host with persistent HTTPS ingress. Apply Supabase migrations with `supabase db push` before deploying the application. Configure the variables in `.env.example` in the hosting environment. Keep `APP_URL` equal to the canonical deployed origin. Only the Supabase URL and publishable key need the `NEXT_PUBLIC_` prefix.

Set the Supabase Auth site URL to the deployed origin and allowlist `https://YOUR_DOMAIN/auth/confirm` and `https://YOUR_DOMAIN/auth/confirm?flow=recovery`. Enable email confirmation and configure SMTP. For cross-device verification, set the confirmation and recovery email templates to these URLs, replacing the origin.

```text
https://YOUR_DOMAIN/auth/confirm?token_hash={{ .TokenHash }}&type=email
https://YOUR_DOMAIN/auth/confirm?token_hash={{ .TokenHash }}&type=recovery
```

The `jeera-files` bucket and Realtime publication are configured in SQL. Use a hosting request-body limit compatible with your expected file sizes. The application accepts up to 10 MB per file and five files per request. Deploy behind a host that supports that upload size or set lower limits consistently. Configure a daily HTTPS GET or POST to `/api/deadlines` with the header `Authorization: Bearer YOUR_CRON_SECRET`. The schedule can be managed by the deployment platform.

Run the acceptance checks against a staging workspace with test accounts.

1. Verify a mentor and a student email. Invite the student, confirm access, and verify that a confirmed but uninvited account remains on the onboarding page.
2. Create a team with a lead account. Request to join with the student account, approve the request, and confirm a student on a separate team cannot load the project URL.
3. Create a project and one issue at each hierarchy level. Assign the task and move it on the board from the student account. Refresh and verify the status, activity, and Epic progress.
4. Install the configured GitHub App, link a test repository, and open a PR with the issue key in its title. Review and merge it. Verify the issue association, GitHub status, activity timeline and assignee notification. Redeliver an event and confirm it produces a single record.
5. Publish an assignment, verify the Realtime unread badge, upload a text response and file, request a revision, then grade the second version. Confirm both versions, download permission, feedback history, and mentor analytics.
6. Request a password reset, follow the recovery URL, and sign in with the updated password. Suspend the student and confirm private records are no longer accessible.

[Supabase Next.js SSR setup](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
