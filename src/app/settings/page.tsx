import { Suspense } from "react";
import { connection } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Server Components: these run on the server, so they can read the database
// directly and send plain HTML to the browser.
export default function SettingsPage() {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <h2 className="mt-6 text-lg font-medium">Connected repos</h2>
      {/* The heading is sent at once; the list streams in when the query is done. */}
      <Suspense fallback={<p className="mt-2 text-gray-600">Loading…</p>}>
        <RepoList />
      </Suspense>
    </main>
  );
}

// TODO(#4): once sign-in exists, only show the signed-in user's team's repos.
async function RepoList() {
  await connection(); // read fresh data on every visit, not once at build time
  const db = createAdminClient();
  const { data: repos, error } = await db
    .from("repos")
    .select("full_name, tasks(count)")
    .order("full_name");

  if (error) return <p className="mt-2 text-red-600">Could not load repos.</p>;
  if (!repos?.length) {
    return (
      <p className="mt-2 text-gray-600">
        No repos yet. Install the CodiCo GitHub App on a repo and its open issues appear here.
      </p>
    );
  }
  return (
    <ul className="mt-2 space-y-2">
      {repos.map((repo) => (
        <li key={repo.full_name} className="rounded border p-3">
          <a href={`https://github.com/${repo.full_name}`} className="font-mono underline">
            {repo.full_name}
          </a>
          <span className="ml-2 text-gray-600">{repo.tasks?.[0]?.count ?? 0} tasks</span>
        </li>
      ))}
    </ul>
  );
}
