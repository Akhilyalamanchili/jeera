"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { appUrl, configured } from "./config";
import { db } from "./supabase";

export type Result = { error?: string; success?: string };
const emailSchema = z.email().max(254);
const passwordSchema = z.string().min(8, "Use at least 8 characters.").max(72);
export async function authenticate(_: Result, form: FormData): Promise<Result> {
  const mode = String(form.get("mode"));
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
    redirect("/");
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
    const { error } = await client.auth.signUp({
      email: email.data,
      password: password.data,
      options: {
        data: { full_name: name.data },
        emailRedirectTo: appUrl() + "/auth/confirm",
      },
    });
    return error
      ? { error: error.message }
      : {
          success:
            "Check your email to verify your account and redeem your Super30 invitation.",
        };
  }
  const { error } = await client.auth.signInWithPassword({
    email: email.data,
    password: password.data,
  });
  if (error) return { error: error.message };
  redirect("/");
}
export async function signOut() {
  if (configured) await (await db()).auth.signOut();
  redirect("/login");
}
