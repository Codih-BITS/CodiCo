import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Next.js 16 runs this before each matching request (it was called middleware.ts before).
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // Every path except static files, images and the GitHub webhook
    // (GitHub has no login cookie, and the webhook must answer fast).
    "/((?!_next/static|_next/image|favicon.ico|api/github|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};