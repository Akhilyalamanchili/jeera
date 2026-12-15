# GitHub App setup

1. Register a GitHub App owned by your GitHub organization or an administrator. Set its homepage to JEERA’s deployed origin.
2. Set the user authorization callback to `https://YOUR_DOMAIN/api/github/callback`. You can leave the setup URL blank and manage installation from GitHub. JEERA uses an explicit authorization step after installation to verify repository access.
3. Enable webhooks at `https://YOUR_DOMAIN/api/github/webhook`. Set a randomly generated secret and supply the same value as `GITHUB_WEBHOOK_SECRET`.
4. Grant the repository permissions JEERA uses: **Metadata** (mandatory), **Issues**, **Pull requests**, **Commit statuses**, **Merge queues**, and **Codespaces metadata** read access. Grant the **Profile** account permission. Subscribe to **Issues**, **Issue comment**, **Pull request**, **Pull request review**, **Status**, and **Merge group** events.
5. Generate a GitHub App private key and download the `.pem` file. Set `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, `GITHUB_APP_PRIVATE_KEY`, and `GITHUB_WEBHOOK_SECRET`. The private key must be the actual PEM contents (`-----BEGIN RSA PRIVATE KEY-----`), either multiline or with escaped newlines. Setting `GITHUB_APP_PRIVATE_KEY` to a key fingerprint will not work.
6. Sign in as a team lead or mentor, open the project’s **GitHub** tab, and choose **Install GitHub App**. Install it on the selected repositories, then return to JEERA and authorize linking by entering `owner/repository`. The GitHub user needs repository admin access for this operation.
7. Any user can connect their GitHub identity from **Profile settings**. Connecting an identity only requires the OAuth client ID and secret (`GITHUB_APP_CLIENT_ID` and `GITHUB_APP_CLIENT_SECRET`); repository linking and installation tokens additionally require a valid App slug and PEM private key. JEERA discards the short-lived user token after authorization and displays the public GitHub profile plus a 13-week commit map.

Send a commit or pull request containing a project issue key such as `JEA-42` in a branch name, title, or commit message. The GitHub tab starts recording development activity once a repository is linked. It records commits, pull requests, reviews, issues, commit statuses, and merge queue events from the configured webhooks. View delivery results in the App’s **Advanced → Recent deliveries**. Redelivery is safe. The integration displays events observed after linking and does not import historical repository webhook activity. Profile commit maps combine public GitHub events with commit activity recorded for linked JEERA repositories.

Callback URL: `https://YOUR_DOMAIN/api/github/callback` · Webhook URL: `https://YOUR_DOMAIN/api/github/webhook`

Deployment note: in Vercel, set `APP_URL` to the production origin (for example `https://jeera.vercel.app`), then register that exact origin’s callback and webhook URLs in GitHub App settings. If `APP_URL` is omitted on Vercel, JEERA falls back to `VERCEL_PROJECT_PRODUCTION_URL`.

[GitHub App user authorization](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app) · [GitHub App JWT authentication](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-json-web-token-jwt-for-a-github-app)
