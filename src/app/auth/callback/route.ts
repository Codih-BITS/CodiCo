import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// GitHub sends the user back here (through Supabase) with a one-time ?code=...
// We swap that code for a login session, stored in cookies, then go home.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}/`);
    }
    console.error("GitHub login failed:", error.message);
  }

  return NextResponse.redirect(`${origin}/?login=failed`);
}