import { createClient } from "@supabase/supabase-js";

const {
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publicKey,
  SUPABASE_SERVICE_ROLE_KEY: secret,
  JEERA_SEED_PASSWORD: password,
} = process.env;
if (
  !url ||
  !["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname) ||
  !publicKey ||
  !secret ||
  !password ||
  password.length < 8
) {
  throw new Error(
    "Use a local Supabase instance and set JEERA_SEED_PASSWORD to at least eight characters.",
  );
}
const workspace = "00000000-0000-4000-8000-000000000030";
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, secret, options);
const value = ({ data, error }) => {
  if (error) throw error;
  return data;
};
async function person(name, email, role) {
  const users = value(
    await service.auth.admin.listUsers({ perPage: 1000 }),
  ).users;
  const user =
    users.find((user) => user.email === email) ||
    value(
      await service.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: name },
      }),
    ).user;
  value(
    await service
      .from("profiles")
      .upsert({ id: user.id, full_name: name, username: email.split("@")[0] }),
  );
  value(
    await service
      .from("workspace_members")
      .upsert({ workspace_id: workspace, user_id: user.id, email, role }),
  );
  const client = createClient(url, publicKey, options);
  value(await client.auth.signInWithPassword({ email, password }));
  return { id: user.id, client };
}
const mentor = await person("Mira Rao", "mentor@example.test", "mentor");
const lead = await person("Aarav Shah", "lead@example.test", "student");
const student = await person("Nila Iyer", "student@example.test", "student");
let team = value(
  await lead.client
    .from("teams")
    .select("id")
    .eq("workspace_id", workspace)
    .eq("name", "Platform Engineering")
    .maybeSingle(),
)?.id;
if (!team) {
  team = value(
    await lead.client.rpc("create_team", {
      w: workspace,
      n: "Platform Engineering",
      d: "Infrastructure and developer tooling for the platform.",
      t: ["Platform", "Infrastructure"],
      s: ["TypeScript", "PostgreSQL"],
      c: 6,
      a: null,
      p: true,
    }),
  );
  value(
    await student.client.rpc("team_request", {
      t: team,
      u: student.id,
      k: "request",
    }),
  );
  value(
    await lead.client.rpc("resolve_team_request", {
      t: team,
      u: student.id,
      k: "request",
      d: "accepted",
    }),
  );
}
const project = value(
  await lead.client
    .from("projects")
    .select("id")
    .eq("workspace_id", workspace)
    .eq("key", "PLT")
    .maybeSingle(),
);
if (!project) {
  const { id } = value(
    await lead.client
      .from("projects")
      .insert({
        workspace_id: workspace,
        team_id: team,
        key: "PLT",
        name: "Developer Platform",
        description: "Build the engineering starter platform.",
        status: "Active",
        lead_id: lead.id,
      })
      .select("id")
      .single(),
  );
  let parent = null;
  for (const [type, title, status] of [
    ["epic", "Standardize project onboarding", "In Progress"],
    ["story", "Create a repeatable local setup", "In Progress"],
    ["task", "Document the workspace bootstrap", "In Progress"],
    ["subtask", "Verify database setup", "To Do"],
  ]) {
    parent = value(
      await lead.client
        .from("issues")
        .insert({
          project_id: id,
          type,
          title,
          status,
          parent_id: parent,
          assignee_id: student.id,
        })
        .select("id")
        .single(),
    ).id;
  }
}
const assignments = value(
  await mentor.client
    .from("assignments")
    .select("id")
    .eq("title", "Engineering design review"),
);
if (!assignments.length)
  value(
    await mentor.client.rpc("create_assignment", {
      w: workspace,
      details: {
        title: "Engineering design review",
        description: "Explain the design of your team project.",
        instructions:
          "Submit an architecture summary and a link to your repository.",
        type: "individual",
        deadline: new Date(Date.now() + 7 * 86400000).toISOString(),
        max_marks: 50,
        criteria: "Clarity, architecture, and trade-offs",
        requirements: "Architecture summary",
      },
      recipients: [student.id],
      full_batch: false,
      publish: true,
      files: [],
    }),
  );
console.log(
  "Seeded the JEERA demo workspace. Sign in as mentor@example.test, lead@example.test, or student@example.test.",
);
