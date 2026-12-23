import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// The "Sign out" button posts a form here. We end the session and go home.
export async function POST(request: Request) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // 303 tells the browser to load the home page with GET, not to POST again.
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}