import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { configured, supabaseUrl, supabaseKey } from "./config";

export async function db() {
  if (!supabaseUrl || !supabaseKey) throw Error("Supabase is not configured");
  const jar = await cookies();
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        try {
          values.forEach(({ name, value, options }) =>
            jar.set(name, value, options),
          );
        } catch {
          /* Proxy refreshes server component sessions. */
        }
      },
    },
  });
}
export function service() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !key)
    throw Error("Server integration credentials are missing");
  return createClient(supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export const session = cache(async () => {
  if (!configured) return null;
  const client = await db();
  const {
    data: { user },
  } = await client.auth.getUser();
  return user;
});
const workspaceError = (message: string): never => {
  throw Error(
    /schema cache|does not exist/i.test(message)
      ? "Supabase migrations are not applied. Run `supabase db push` or apply supabase/migrations in order."
      : message,
  );
};
export const workspace = cache(async () => {
  if (!configured) return null;
  const client = await db();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) redirect("/login");
  let result = await client
    .from("workspace_members")
    .select("workspace_id,role,workspaces(name,max_team_size,story_points)")
    .eq("user_id", user.id)
    .eq("active", true)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!result.data && !result.error) {
    await client.rpc("redeem_workspace_invites");
    // Invitations always create student memberships; this filter also keeps the
    // lookup distinct so Next cannot reuse the earlier empty response.
    result = await client
      .from("workspace_members")
      .select("workspace_id,role,workspaces(name,max_team_size,story_points)")
      .eq("user_id", user.id)
      .eq("active", true)
      .eq("role", "student")
      .order("created_at")
      .limit(1)
      .maybeSingle();
  }
  if (result.error) workspaceError(result.error.message);
  if (!result.data) {
    const suspended = await client
      .from("workspace_members")
      .select("workspace_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();
    if (suspended.data) redirect("/login?error=access");
    const joined = await client.rpc("join_shared_workspace");
    if (joined.error) workspaceError(joined.error.message);
    result = await client
      .from("workspace_members")
      .select("workspace_id,role,workspaces(name,max_team_size,story_points)")
      .eq("workspace_id", joined.data as string)
      .eq("user_id", user.id)
      .eq("active", true)
      .maybeSingle();
  }
  if (result.error) workspaceError(result.error.message);
  if (!result.data) throw Error("Unable to join the workspace");
  const { data: profile } = await client
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  return {
    client,
    user,
    profile: profile as import("./types").Profile | null,
    id: result.data.workspace_id as string,
    role: result.data.role as string,
    mentor: result.data.role !== "student",
    settings: result.data.workspaces as unknown as {
      name: string;
      max_team_size: number;
      story_points: number[];
    },
  };
});
export type Context = NonNullable<Awaited<ReturnType<typeof workspace>>>;
export async function rows<T>(
  query: PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw Error(error.message);
  return (data ?? []) as T[];
}
