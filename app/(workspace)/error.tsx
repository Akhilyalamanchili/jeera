"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="panel padded">
      <h1>Unable to load this page</h1>
      <p className="muted">Try again or return to your workspace.</p>
      {process.env.NODE_ENV !== "production" && (
        <p className="muted preserve">{error.message}</p>
      )}
      <div className="row-actions">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/dashboard">Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
