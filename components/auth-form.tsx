"use client";
import { useActionState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { authenticate } from "@/lib/auth-actions";
import { Button } from "./ui/button";
export function AuthForm({ mode, portal }: { mode: string; portal?: string }) {
  const [state, action, pending] = useActionState(authenticate, {});
  const schema = z.object({
    email: mode === "update-password" ? z.string().optional() : z.email(),
    password: mode === "reset" ? z.string().optional() : z.string().min(8),
    full_name: mode === "register" ? z.string().min(2) : z.string().optional(),
  });
  const { register, trigger } = useForm({
    resolver: zodResolver(schema),
    mode: "onBlur",
  });
  return (
    <form
      action={action}
      className="form-stack auth-form"
      onBlur={() => void trigger()}
    >
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="portal" value={portal ?? "student"} />
      {mode === "register" && (
        <label>
          Full name
          <input
            {...register("full_name")}
            placeholder="Alex Morgan"
            autoComplete="name"
            minLength={2}
            required
          />
        </label>
      )}
      {mode !== "update-password" && (
        <label>
          Work email
          <input
            {...register("email")}
            placeholder="you@company.com"
            type="email"
            autoComplete="email"
            required
          />
        </label>
      )}
      {mode !== "reset" && (
        <label>
          Password
          <input
            {...register("password")}
            placeholder={
              mode === "login" ? "Your password" : "At least 8 characters"
            }
            type="password"
            minLength={8}
            required
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
          />
        </label>
      )}
      {state.error && (
        <p role="alert" className="error-text">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="success-text">
          {state.success}
        </p>
      )}
      <Button className="button-block" disabled={pending}>
        {pending
          ? "Please wait…"
          : {
              login: "Sign in",
              register: "Create account",
              reset: "Send reset link",
              "update-password": "Update password",
            }[mode]}
      </Button>
    </form>
  );
}
