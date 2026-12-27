// The weekly job. Vercel Cron calls this URL every Monday (see vercel.json).
// "30 3 * * 1" there means Monday 03:30 UTC, which is 9:00 in India. On Vercel's
// free plan it can come at any point in that UTC hour, so 8:30 to 9:30.
// This file runs on the server only.
export async function GET(request: Request) {
  // Look at the request before anything else. If this function could answer
  // without it, Next.js might run it once during the build and reuse that answer.
  const authorization = request.headers.get("authorization");

  // Anyone can open this URL, so the caller must know our secret. Vercel sends
  // "Authorization: Bearer <CRON_SECRET>" by itself once the env var is set.
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("CRON_SECRET is not set");
    return new Response("Server not configured", { status: 500 });
  }
  if (authorization !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  // TODO(#13): for each team, find the stuck tasks and collect the week's
  // events. Waits for the tables (#29) and the server database client (#21).
  // Vercel sometimes calls twice for the same Monday, so running this again
  // must be harmless.
  console.log("Weekly job called");
  return Response.json({ ok: true });
}
