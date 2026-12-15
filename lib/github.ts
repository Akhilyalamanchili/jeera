import { createSign } from "node:crypto";
import { z } from "zod";
import { appUrl } from "./config";

function normalizePrivateKey(value?: string) {
  if (!value) return null;
  const key = value
    .trim()
    .replace(/^["']|["']$/g, "")
    .replaceAll("\\n", "\n");
  return key.includes("-----BEGIN") && key.includes("-----END") ? key : null;
}

export function githubOAuthConfig() {
  const { GITHUB_APP_CLIENT_ID: client, GITHUB_APP_CLIENT_SECRET: secret } =
    process.env;
  return client && secret ? { client, secret } : null;
}

export function githubAppConfig() {
  const { GITHUB_APP_ID: id, GITHUB_APP_SLUG: slug } = process.env;
  const key = normalizePrivateKey(process.env.GITHUB_APP_PRIVATE_KEY);
  return id && slug && key ? { id, slug, key } : null;
}

export function githubConfig() {
  const oauth = githubOAuthConfig();
  const app = githubAppConfig();
  return oauth && app ? { ...oauth, ...app } : null;
}

export const callback = () => appUrl() + "/api/github/callback";

const apiHeaders = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "JEERA",
};

export async function githubApi(path: string, token: string) {
  const result = await fetch("https://api.github.com" + path, {
    headers: { ...apiHeaders, Authorization: "Bearer " + token },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!result.ok) throw Error("GitHub API returned " + result.status);
  return result.json() as Promise<unknown>;
}

export async function userToken(
  code: string,
  config: NonNullable<ReturnType<typeof githubOAuthConfig>>,
) {
  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: config.client,
      client_secret: config.secret,
      code,
      redirect_uri: callback(),
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error("GitHub authorization failed");
  return z.object({ access_token: z.string() }).parse(await response.json())
    .access_token;
}

export function appJwt(
  config: NonNullable<ReturnType<typeof githubAppConfig>>,
) {
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const data =
    encode({ alg: "RS256", typ: "JWT" }) +
    "." +
    encode({ iat: now - 60, exp: now + 540, iss: config.id });
  return (
    data +
    "." +
    createSign("RSA-SHA256").update(data).sign(config.key, "base64url")
  );
}

const githubUserSchema = z.object({
  id: z.number(),
  login: z.string(),
  name: z.string().nullable().optional(),
  avatar_url: z.string().optional(),
  html_url: z.string().optional(),
  bio: z.string().nullable().optional(),
  public_repos: z.number().optional(),
  followers: z.number().optional(),
  following: z.number().optional(),
});

export type GitHubUserProfile = z.infer<typeof githubUserSchema>;

export type GitHubCommit = {
  id: string;
  title: string;
  url: string;
  date: string;
  repo: string;
};

export async function githubUserProfile(username: string) {
  try {
    const response = await fetch(
      "https://api.github.com/users/" + encodeURIComponent(username),
      {
        headers: apiHeaders,
        next: { revalidate: 600 },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) return null;
    const parsed = githubUserSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

const publicEventSchema = z.object({
  type: z.string(),
  created_at: z.string(),
  repo: z.object({ name: z.string() }),
  payload: z
    .object({
      commits: z
        .array(
          z.object({
            sha: z.string(),
            message: z.string(),
            url: z.string().optional(),
            author: z.object({ username: z.string().optional() }).optional(),
          }),
        )
        .optional(),
    })
    .optional(),
});

export async function githubPublicCommits(username: string) {
  const commits: GitHubCommit[] = [];
  try {
    for (let page = 1; page <= 3; page++) {
      const response = await fetch(
        "https://api.github.com/users/" +
          encodeURIComponent(username) +
          "/events/public?per_page=100&page=" +
          page,
        {
          headers: apiHeaders,
          next: { revalidate: 600 },
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!response.ok) break;
      const parsed = z
        .array(publicEventSchema)
        .safeParse(await response.json());
      if (!parsed.success) break;
      for (const event of parsed.data) {
        if (event.type !== "PushEvent") continue;
        for (const commit of event.payload?.commits ?? []) {
          commits.push({
            id: commit.sha,
            title: commit.message.split("\n")[0],
            url:
              commit.url ||
              "https://github.com/" + event.repo.name + "/commit/" + commit.sha,
            date: event.created_at,
            repo: event.repo.name,
          });
        }
      }
      if (parsed.data.length < 100) break;
    }
  } catch {
    return commits;
  }
  return commits;
}
