import { after } from "next/server";
import { verifyGitHubSignature } from "@/lib/github/verify-signature";
import { affectedIssues } from "@/lib/github/affected-issues";
import { importRepo, removeTask, syncIssues } from "@/lib/github/sync";
import { createAdminClient } from "@/lib/supabase/admin";

// GitHub sends a POST here for every event the CodiCo GitHub App subscribes to
// (issues, issue_comment, pull_request, push, create, plus installation events that every
// GitHub App gets). This file runs on the server only.
export async function POST(request: Request) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) {
    console.error("GITHUB_WEBHOOK_SECRET is not set");
    return new Response("Server not configured", { status: 500 });
  }

  // Read the body as plain text: the signature is computed over the exact
  // bytes GitHub sent, so we must verify before parsing the JSON.
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  if (!verifyGitHubSignature(rawBody, signature, secret)) {
    return new Response("Invalid signature", { status: 401 });
  }

  const event = request.headers.get("x-github-event") ?? "unknown"; // e.g. "issues"
  const deliveryId = request.headers.get("x-github-delivery"); // unique per delivery
  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    // Happens if the GitHub App's webhook content type isn't application/json.
    return new Response("Body is not JSON", { status: 400 });
  }
  const repoName: string | undefined = payload.repository?.full_name;
  const installationId: number | undefined = payload.installation?.id;

  // 1. Keep a raw log of every event (#8). GitHub may resend a delivery, so
  //    upsert on delivery_id instead of inserting twice.
  const db = createAdminClient();
  const { error } = await db.from("events").upsert(
    { delivery_id: deliveryId, event, action: payload.action ?? null, repo_full_name: repoName ?? null, payload },
    { onConflict: "delivery_id" },
  );
  if (error) {
    console.error("Could not save webhook event", error);
    return new Response("Could not save event", { status: 500 }); // GitHub shows it as failed
  }

  // 2. Update tasks after we reply. GitHub marks a delivery as failed if we
  //    take over 10 seconds, and talking to the GitHub API can be slow.
  after(async () => {
    if (!installationId) return;
    if (event === "installation" && payload.action === "created") {
      for (const repo of payload.repositories ?? []) await importRepo(installationId, repo);
    } else if (event === "installation_repositories" && payload.action === "added") {
      for (const repo of payload.repositories_added ?? []) await importRepo(installationId, repo);
    } else if (event === "issues" && ["deleted", "transferred"].includes(payload.action)) {
      await removeTask(payload.repository.id, payload.issue.number);
    } else if (payload.repository) {
      // A new branch, a push or a new comment is work happening right now.
      // (Deleting a branch also sends a push, but that isn't work.)
      const isWork =
        event === "create" ||
        (event === "push" && !payload.deleted) ||
        (event === "issue_comment" && payload.action === "created");
      const deletedBranch =
        event === "push" && payload.deleted && payload.ref?.startsWith("refs/heads/")
          ? payload.ref.replace("refs/heads/", "")
          : null;
      await syncIssues(
        installationId,
        payload.repository,
        affectedIssues(event, payload),
        isWork ? new Date() : null,
        deletedBranch,
      );
    }
  });

  return new Response("ok", { status: 200 });
}
