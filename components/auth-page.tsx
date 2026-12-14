import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { Brand } from "./brand";
import { AuthForm } from "./auth-form";

const copy: Record<string, { title: string; description: string }> = {
  login: {
    title: "Student sign in",
    description: "Sign in to your class workspace.",
  },
  register: {
    title: "Create your student account",
    description:
      "Join the shared class workspace with your email and password.",
  },
  reset: {
    title: "Reset your password",
    description: "We will email you a secure link to set a new password.",
  },
  "update-password": {
    title: "Choose a new password",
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
        description: "Open the class dashboard with your mentor account.",
      }
    : (copy[mode] ?? copy.login);
  return (
    <main className="auth-shell">
      <section className="auth-aside">
        <Link href="/" aria-label="JEERA home">
          <Brand />
        </Link>
        <div className="auth-aside-copy">
          <h2>
            {mentor
              ? "Mentor access for the class workspace."
              : "Your class workspace for planning and shipping."}
          </h2>
          <ul>
            <li>
              <CheckCircle2 size={17} />
              Form teams and create class projects
            </li>
            <li>
              <CheckCircle2 size={17} />
              Track tasks, deadlines, and reviews
            </li>
            <li>
              <CheckCircle2 size={17} />
              {mentor
                ? "Manage members and follow every team"
                : "See every team’s progress in one place"}
            </li>
          </ul>
        </div>
        <small>One shared workspace for the whole class.</small>
      </section>

      <section className="auth-main">
        <div className="auth-panel">
          <Link className="auth-back" href="/">
            <ArrowLeft size={15} /> Back to home
          </Link>
          <div className="auth-panel-brand">
            <Brand />
          </div>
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
      </section>
    </main>
  );
}
