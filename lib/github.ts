import { createSign } from "node:crypto";
import { z } from "zod";
import { appUrl } from "./config";

export function githubConfig() {
  const {
    GITHUB_APP_ID: id,
    GITHUB_APP_SLUG: slug,
    GITHUB_APP_CLIENT_ID: client,
    GITHUB_APP_CLIENT_SECRET: secret,
    GITHUB_APP_PRIVATE_KEY: key,
  } = process.env;
  return id && slug && client && secret && key
    ? { id, slug, client, secret, key: key.replaceAll("\\n", "\n") }
    : null;
}
export const callback = () => appUrl() + "/api/github/callback";
export async function githubApi(path: string, token: string) {
  const result = await fetch("https://api.github.com" + path, {
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!result.ok) throw Error("GitHub API returned " + result.status);
  return result.json() as Promise<unknown>;
}
export async function userToken(
  code: string,
  config: NonNullable<ReturnType<typeof githubConfig>>,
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
export function appJwt(config: NonNullable<ReturnType<typeof githubConfig>>) {
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const data =
    encode({ alg: "RS256", typ: "JWT" }) +
    "." +
    encode({ iat: now - 60, exp: now + 540, iss: config.client });
  return (
    data +
    "." +
    createSign("RSA-SHA256").update(data).sign(config.key, "base64url")
  );
}
