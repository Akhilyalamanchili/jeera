import Link from "next/link";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth-actions";
export default function Page() {
  return (
    <main className="auth-page">
      <div className="auth-panel">
        <Brand />
        <h1>Workspace invitation required</h1>
        <p>Ask a Super30 mentor to invite your verified email address.</p>
        <Button asChild>
          <Link href="/">Check access</Link>
        </Button>
        <form action={signOut}>
          <Button variant="outline">Sign out</Button>
        </form>
      </div>
    </main>
  );
}
