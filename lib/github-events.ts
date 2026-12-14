import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
export function verifySignature(
  raw: Buffer,
  signature: string | null,
  secret: string,
) {
  if (!signature || !/^sha256=[0-9a-f]{64}$/.test(signature)) return false;
  return timingSafeEqual(
    Buffer.from(signature.slice(7), "hex"),
    createHmac("sha256", secret).update(raw).digest(),
  );
}
export function issueKeys(...values: (string | undefined)[]) {
  return [
    ...new Set(
      values
        .join(" ")
        .toUpperCase()
        .match(/\b[A-Z][A-Z0-9]{1,9}-[1-9]\d*\b/g) ?? [],
    ),
  ];
}
const actor = z
  .object({
    login: z.string().optional(),
    username: z.string().optional(),
    id: z.number().optional(),
  })
  .nullish();
const pr = z.object({
  number: z.number(),
  title: z.string(),
  body: z.string().nullish(),
  html_url: z.string(),
  user: actor,
  head: z.object({ ref: z.string() }),
  merged: z.boolean().optional(),
  state: z.string(),
  updated_at: z.string(),
});
const payload = z.object({
  action: z.string().optional(),
  installation: z.object({ id: z.number() }).optional(),
  repository: z.object({ id: z.number() }).optional(),
  sender: actor,
  repositories_removed: z.array(z.object({ id: z.number() })).optional(),
  ref: z.string().optional(),
  commits: z
    .array(
      z.object({
        id: z.string(),
        message: z.string(),
        url: z.string(),
        timestamp: z.string(),
        author: actor,
      }),
    )
    .optional(),
  pull_request: pr.optional(),
  review: z
    .object({
      id: z.number(),
      state: z.string(),
      html_url: z.string(),
      submitted_at: z.string(),
      user: actor,
    })
    .optional(),
});
export function parseEvents(event: string, raw: unknown) {
  const p = payload.parse(raw);
  const events = [];
  if (event === "push")
    for (const commit of p.commits ?? [])
      events.push({
        kind: "commit",
        id: commit.id,
        title: commit.message.split("\n")[0],
        actor: commit.author?.username,
        url: commit.url,
        date: commit.timestamp,
        keys: issueKeys(p.ref, commit.message),
      });
  const pull = p.pull_request;
  if (event === "pull_request" && pull)
    events.push({
      kind: "pull_request",
      id: String(pull.number),
      title: pull.title,
      actor: pull.user?.login,
      url: pull.html_url,
      date: pull.updated_at,
      state: pull.merged ? "Merged" : pull.state === "open" ? "Open" : "Closed",
      keys: issueKeys(pull.title, pull.body ?? undefined, pull.head.ref),
    });
  const rev = p.review;
  if (event === "pull_request_review" && pull && rev)
    events.push({
      kind: "review",
      id: String(rev.id),
      title: "PR #" + pull.number + " · " + pull.title,
      actor: rev.user?.login,
      url: rev.html_url,
      date: rev.submitted_at,
      state: p.action === "dismissed" ? "dismissed" : rev.state,
      keys: issueKeys(pull.title, pull.body ?? undefined, pull.head.ref),
    });
  return {
    iid: p.installation?.id ?? null,
    rid: p.repository?.id ?? null,
    events,
    installation_active:
      event === "installation"
        ? ["deleted", "suspend"].includes(p.action ?? "")
          ? false
          : ["created", "unsuspend"].includes(p.action ?? "")
            ? true
            : null
        : null,
    removed_repos: p.repositories_removed?.map((r) => r.id) ?? [],
    revoked_user:
      event === "github_app_authorization" ? (p.sender?.id ?? null) : null,
  };
}
