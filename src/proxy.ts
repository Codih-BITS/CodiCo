import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Next.js 16 runs this before each matching request (it was called middleware.ts before).
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // Every path except static files, images, the GitHub webhook and the cron job
    // (GitHub and Vercel have no login cookie, and the webhook must answer fast).
    "/((?!_next/static|_next/image|favicon.ico|api/github|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};