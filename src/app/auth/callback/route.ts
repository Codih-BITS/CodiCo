import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { joinTeams } from "@/lib/teams/join";

// GitHub sends the user back here (through Supabase) with a one-time ?code=...
// We swap that code for a login session, stored in cookies, then go home.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Join the teams whose repos this person can push to (#30), so their
      // board isn't empty. A failure here must never block signing in.
      const login: string | undefined = data.user.user_metadata.user_name;
      if (login) {
        try {
          await joinTeams(data.user.id, login);
        } catch (err) {
          console.error("Could not join teams", err);
        }
      }
      return NextResponse.redirect(`${origin}/`);
    }
    console.error("GitHub login failed:", error.message);
  }

  return NextResponse.redirect(`${origin}/?login=failed`);
}