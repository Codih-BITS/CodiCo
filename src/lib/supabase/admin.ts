import "server-only"; // the build fails if browser code ever imports this file
import { createClient } from "@supabase/supabase-js";

/**
 * A Supabase client with the service-role key. It skips row-level security, so
 * it must only be used in server code that has no logged-in user, like the
 * GitHub webhook. Never import this from a "use client" component.
 * For logged-in users, use client.ts or server.ts next to this file instead.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase env vars are not set");
  return createClient(url, key, { auth: { persistSession: false } });
}
