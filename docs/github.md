# GitHub App setup

1. Register a GitHub App owned by the Super30 organization or an administrator. Set its homepage to JEERA’s deployed origin.
2. Set the user authorization callback to `https://YOUR_DOMAIN/api/github/callback`. Leave the setup URL blank and manage installation from GitHub. JEERA uses an explicit authorization step after installation to verify repository access.
3. Enable webhooks at `https://YOUR_DOMAIN/api/github/webhook`. Set a randomly generated secret and supply the same value as `GITHUB_WEBHOOK_SECRET`.
4. Grant repository **Contents**, **Metadata**, and **Pull requests** read access. Subscribe to **Push**, **Pull request**, and **Pull request review**.
5. Generate an App private key. Set `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, and `GITHUB_APP_PRIVATE_KEY`. The private key accepts a multiline PEM or escaped newlines.
6. Sign in as a team lead or mentor, open the project’s **GitHub** tab, and choose **Install GitHub App**. Install it on the selected repositories, then return to JEERA and authorize linking by entering `owner/repository`. The GitHub user needs repository admin access for this operation.
7. Students can link their own GitHub identity from **Profile settings**. JEERA discards the short-lived user token after authorization.

Send a commit or pull request containing a project issue key such as `JEA-42` in a branch name, title, or commit message. The GitHub tab starts recording development activity once a repository is linked. View delivery results in the App’s **Advanced → Recent deliveries**. Redelivery is safe. The integration displays events observed after linking. It does not import historical repository activity.

[GitHub App user authorization](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app) · [GitHub App JWT authentication](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-json-web-token-jwt-for-a-github-app)
