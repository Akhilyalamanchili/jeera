"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
import { appUrl, configured } from "./config";
import { db, service } from "./supabase";

export type Result = { error?: string; success?: string };
const emailSchema = z.email().max(254);
const passwordSchema = z.string().min(8, "Use at least 8 characters.").max(72);

// Supabase refuses to send confirmation mail to reserved/test domains and when
// the project email rate limit is exhausted. Both mean signup cannot complete
// through the normal confirmation-email flow.
const emailDeliveryBlocked = (error: AuthError) =>
  error.code === "email_address_invalid" ||
  error.code === "email_address_not_authorized" ||
  error.code === "over_email_send_rate_limit" ||
  error.code === "over_request_rate_limit" ||
  /email address .* is invalid|rate limit/i.test(error.message);

const adminClient = () => {
  try {
    return service();
  } catch {
    return null;
  }
};

async function confirmExistingUser(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  email: string,
) {
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) return false;
    const found = data.users.find(
      (user) => user.email?.toLowerCase() === email.toLowerCase(),
    );
    if (found) {
      if (found.email_confirmed_at) return true;
      const { error: updateError } = await admin.auth.admin.updateUserById(
        found.id,
        { email_confirm: true },
      );
      return !updateError;
    }
    if (data.users.length < 200) return false;
  }
  return false;
}
export async function authenticate(_: Result, form: FormData): Promise<Result> {
  const mode = String(form.get("mode"));
  const portal = String(form.get("portal") ?? "student");
  if (!configured)
    return { error: "Configure Supabase before using authentication." };
  const client = await db();
  const email = emailSchema.safeParse(form.get("email"));
  const password = passwordSchema.safeParse(form.get("password"));
  if (mode === "update-password") {
    if (!password.success) return { error: password.error.issues[0].message };
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user) return { error: "Open the password reset link first." };
    const { error } = await client.auth.updateUser({ password: password.data });
    if (error) return { error: error.message };
    redirect("/dashboard");
  }
  if (!email.success) return { error: "Enter a valid email address." };
  if (mode === "reset") {
    const { error } = await client.auth.resetPasswordForEmail(email.data, {
      redirectTo: appUrl() + "/auth/confirm?flow=recovery",
    });
    return error
      ? { error: error.message }
      : {
          success: "If the account exists, a reset link will arrive by email.",
        };
  }
  if (!password.success) return { error: password.error.issues[0].message };
  if (mode === "register") {
    const name = z
      .string()
      .trim()
      .min(2)
      .max(120)
      .safeParse(form.get("full_name"));
    if (!name.success) return { error: "Enter your full name." };
    const { data, error } = await client.auth.signUp({
      email: email.data,
      password: password.data,
      options: {
        data: { full_name: name.data },
        emailRedirectTo: appUrl() + "/auth/confirm",
      },
    });
    if (error) {
      if (!emailDeliveryBlocked(error)) return { error: error.message };
      const admin = adminClient();
      if (!admin)
        return {
          error:
            "Supabase could not send a confirmation email (blocked domain or rate limit). Set SUPABASE_SERVICE_ROLE_KEY on the server to allow confirmed signups without email, or disable Confirm email in Supabase Auth.",
        };
      const { error: createError } = await admin.auth.admin.createUser({
        email: email.data,
        password: password.data,
        email_confirm: true,
        user_metadata: { full_name: name.data },
      });
      if (createError) {
        if (/already|exists/i.test(createError.message)) {
          const { error: existingLogin } = await client.auth.signInWithPassword(
            {
              email: email.data,
              password: password.data,
            },
          );
          if (!existingLogin) redirect("/dashboard");
          if (
            existingLogin.code === "email_not_confirmed" &&
            (await confirmExistingUser(admin, email.data))
          ) {
            const { error: retry } = await client.auth.signInWithPassword({
              email: email.data,
              password: password.data,
            });
            if (!retry) redirect("/dashboard");
          }
          return {
            error:
              "An account with this email already exists. Sign in instead.",
          };
        }
        return { error: createError.message };
      }
      const { error: loginError } = await client.auth.signInWithPassword({
        email: email.data,
        password: password.data,
      });
      if (loginError) return { error: loginError.message };
      redirect("/dashboard");
    }
    if (data.session) redirect("/dashboard");
    return {
      success:
        "Check your inbox to verify your email address, then sign in to join the workspace.",
    };
  }
  const { data: auth, error } = await client.auth.signInWithPassword({
    email: email.data,
    password: password.data,
  });
  if (error) return { error: error.message };
  if (!auth.user) return { error: "Unable to sign in. Try again." };
  if (portal === "mentor") {
    const { data: membership } = await client
      .from("workspace_members")
      .select("role")
      .eq("user_id", auth.user.id)
      .eq("active", true)
      .limit(1)
      .maybeSingle();
    if (!membership || membership.role === "student") {
      await client.auth.signOut();
      return { error: "This account does not have mentor access." };
    }
    redirect("/mentor");
  }
  redirect("/dashboard");
}
export async function signOut() {
  if (configured) await (await db()).auth.signOut();
  redirect("/login");
}
