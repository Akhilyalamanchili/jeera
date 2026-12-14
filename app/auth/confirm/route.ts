import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { appUrl, configured } from "@/lib/config";
export async function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const type = search.get("type") as EmailOtpType | null;
  const hash = search.get("token_hash");
  const code = search.get("code");
  if (configured) {
    const client = await db();
    if (
      hash &&
      type &&
      ["email", "signup", "recovery", "invite"].includes(type)
    ) {
      const { error } = await client.auth.verifyOtp({ type, token_hash: hash });
      if (!error)
        return NextResponse.redirect(
          new URL(type === "recovery" ? "/reset?mode=update" : "/", appUrl()),
        );
    } else if (code) {
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (!error)
        return NextResponse.redirect(
          new URL(
            search.get("flow") === "recovery" ? "/reset?mode=update" : "/",
            appUrl(),
          ),
        );
    }
  }
  return NextResponse.redirect(new URL("/login?error=verification", appUrl()));
}
