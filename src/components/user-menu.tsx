import Image from "next/image";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SignInButton } from "./sign-in-button";
 
// Runs on the server: reads the login cookie and shows either the user or a sign-in button.
export async function UserMenu() {
  // Who is logged in is different for every visitor, so wait for the real request
  // instead of letting Next.js try to build this part ahead of time.
  await connection();
 
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
 
  if (!user) {
    return <SignInButton />;
  }
 
  // GitHub's profile details, saved by Supabase when the user signed in.
  const name: string =
    user.user_metadata.full_name || user.user_metadata.user_name || user.email || "GitHub user";
  const avatarUrl: string | undefined = user.user_metadata.avatar_url;
 
  return (
    <div className="flex items-center gap-3">
      {avatarUrl && (
        <Image src={avatarUrl} alt="" width={32} height={32} className="rounded-full" />
      )}
      <span className="text-sm font-medium">{name}</span>
      <form action="/auth/signout" method="post">
        <button className="text-sm text-zinc-500 underline hover:text-zinc-700">
          Sign out
        </button>
      </form>
    </div>
  );
}
 