import { createClient } from "@supabase/supabase-js";

/**
 * A Supabase client with the service-role key. It skips row-level security, so
 * it must only be used in server code that has no logged-in user, like the
 * GitHub webhook. Never import this from a "use client" component.
 *
 * NOTE for #3: Dhruv's server/browser clients (for logged-in users) live next
 * to this file. This one is separate on purpose.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase env vars are not set");
  return createClient(url, key, { auth: { persistSession: false } });
}
