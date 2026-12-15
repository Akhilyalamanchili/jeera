import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "./brand";
import { AuthForm } from "./auth-form";

const copy: Record<
  string,
  { title: string; label: string; description: string }
> = {
  login: {
    title: "Student sign in",
    label: "Student portal",
    description: "Sign in to your class workspace.",
  },
  register: {
    title: "Create your student account",
    label: "Create account",
    description:
      "Join the shared class workspace with your email and password.",
  },
  reset: {
    title: "Reset your password",
    label: "Password reset",
    description: "We will email you a secure link to set a new password.",
  },
  "update-password": {
    title: "Choose a new password",
    label: "Account security",
    description: "Enter a new password for your JEERA account.",
  },
};

export function AuthPage({
  mode,
  error,
  portal,
}: {
  mode: string;
  error?: string;
  portal?: "mentor";
}) {
  const mentor = portal === "mentor" && mode === "login";
  const content = mentor
    ? {
        title: "Mentor sign in",
        label: "Mentor portal",
        description: "Open the class dashboard with your mentor account.",
      }
    : (copy[mode] ?? copy.login);
  return (
    <main className="auth-shell">
      <section className="auth-main">
        <header className="auth-topbar">
          <Link href="/" className="auth-home-brand" aria-label="JEERA home">
            <Brand />
          </Link>
          <Link className="auth-back" href="/">
            <ArrowLeft size={15} /> Back to home
          </Link>
        </header>

        <div className="auth-panel">
          <span className="auth-eyebrow">{content.label}</span>
          <h1>{content.title}</h1>
          <p className="auth-subtitle">{content.description}</p>
          {error && (
            <p role="alert" className="error-text">
              {error === "access"
                ? "Your access to this workspace is suspended. Contact a mentor."
                : "This verification link expired or has already been used."}
            </p>
          )}
          <AuthForm mode={mode} portal={portal} />
          <div className="auth-links">
            {mentor ? (
              <span>
                Student? <Link href="/login">Student sign in</Link>
              </span>
            ) : mode === "login" ? (
              <>
                <span>
                  New to JEERA? <Link href="/register">Create an account</Link>
                </span>
                <Link href="/reset">Forgot password?</Link>
              </>
            ) : mode === "register" ? (
              <span>
                Already have an account? <Link href="/login">Sign in</Link>
              </span>
            ) : (
              <Link href="/login">Back to sign in</Link>
            )}
          </div>
        </div>

        <footer className="auth-main-foot">
          <span>
            {mentor ? "Mentor workspace access" : "Student workspace access"}
          </span>
          <span>One shared workspace for the whole class.</span>
        </footer>
      </section>
    </main>
  );
}
