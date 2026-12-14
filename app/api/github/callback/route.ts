import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { workspace, service } from "@/lib/supabase";
import { appJwt, githubApi, githubConfig, userToken } from "@/lib/github";
import { appUrl } from "@/lib/config";
export async function GET(request: Request) {
  const ctx = await workspace();
  const config = githubConfig();
  const jar = await cookies();
  const cookie = jar.get("jeera_github");
  jar.set("jeera_github", "", { path: "/api/github", maxAge: 0 });
  const search = new URL(request.url).searchParams;
  let target = "/profile";
  try {
    const saved = z
      .object({
        state: z.string(),
        pid: z.uuid().nullable(),
        repo: z.string().nullable(),
        user: z.uuid(),
      })
      .parse(JSON.parse(cookie?.value || "null"));
    if (saved.pid) target = "/projects/" + saved.pid + "/github";
    const code = search.get("code");
    if (
      !ctx ||
      !config ||
      !code ||
      saved.state !== search.get("state") ||
      saved.user !== ctx.user.id
    )
      throw Error("Invalid authorization session");
    const token = await userToken(code, config);
    const identity = z
      .object({ id: z.number(), login: z.string() })
      .parse(await githubApi("/user", token));
    if (saved.pid && saved.repo) {
      const permitted = await ctx.client.rpc("manages_project", {
        p: saved.pid,
      });
      if (!permitted.data) throw Error("Project lead access required");
      const path = "/repos/" + saved.repo;
      const repo = z
        .object({
          id: z.number(),
          full_name: z.string(),
          html_url: z.url(),
          default_branch: z.string(),
          private: z.boolean(),
          permissions: z.object({ admin: z.boolean() }),
        })
        .parse(await githubApi(path, token));
      if (!repo.permissions.admin)
        throw Error("Repository admin access required to link a project");
      const installation = z
        .object({
          id: z.number(),
          account: z.object({ login: z.string() }),
          suspended_at: z.string().nullable(),
        })
        .parse(await githubApi(path + "/installation", appJwt(config)));
      if (installation.suspended_at)
        throw Error("GitHub installation is suspended");
      const { error } = await service().rpc("link_github_repo", {
        p: saved.pid,
        installation: {
          id: installation.id,
          account: installation.account.login,
        },
        repo,
      });
      if (error) throw Error(error.message);
    } else {
      const { error } = await service()
        .from("profiles")
        .update({
          github_username: identity.login,
          github_user_id: identity.id,
        })
        .eq("id", ctx.user.id);
      if (error) throw Error(error.message);
    }
    return NextResponse.redirect(
      new URL(target + "?github=connected", appUrl()),
    );
  } catch {
    return NextResponse.redirect(new URL(target + "?github=failed", appUrl()));
  }
}
