import Link from "next/link";
import { Brand } from "./brand";
import { AuthForm } from "./auth-form";
export function AuthPage({ mode, error }: { mode: string; error?: boolean }) {
  const title = {
    login: "Sign in to JEERA",
    register: "Join Super30",
    reset: "Reset your password",
    "update-password": "Choose a new password",
  }[mode];
  return (
    <main className="auth-page">
      <div className="auth-panel">
        <Brand />
        <h1>{title}</h1>
        {mode === "register" && (
          <p className="muted">
            Register with the email address on your workspace invitation.
          </p>
        )}
        {error && (
          <p role="alert" className="error-text">
            This verification link expired or has already been used.
          </p>
        )}
        <AuthForm mode={mode} />
        <div className="auth-links">
          {mode === "login" ? (
            <>
              <Link href="/register">Create an account</Link>
              <Link href="/reset">Forgot password?</Link>
            </>
          ) : (
            <Link href="/login">Back to sign in</Link>
          )}
        </div>
      </div>
    </main>
  );
}
