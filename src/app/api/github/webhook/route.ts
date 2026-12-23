import { verifyGitHubSignature } from "@/lib/github/verify-signature";

// GitHub sends a POST here for every event the CodiCo GitHub App subscribes to
// (issues, pull_request, push, create). This file runs on the server only.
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

  const event = request.headers.get("x-github-event"); // e.g. "issues"
  const deliveryId = request.headers.get("x-github-delivery"); // unique per delivery
  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    // Happens if the GitHub App's webhook content type isn't application/json.
    return new Response("Body is not JSON", { status: 400 });
  }

  // TODO(#5): save { deliveryId, event, action, repo, payload } to the events
  // table once the Supabase client (#3) and schema (#5) exist.
  console.log("GitHub webhook", {
    deliveryId,
    event,
    action: payload.action,
    repo: payload.repository?.full_name,
  });

  // Answer fast: GitHub marks a delivery as failed if we take over 10 seconds.
  return new Response("ok", { status: 200 });
}
