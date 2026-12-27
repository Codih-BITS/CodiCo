// Sends a message to a Discord channel through a webhook: a secret link that
// posts whatever we send it into one channel. Use on the server only, because
// anyone who has the link can post there.
// https://docs.discord.com/developers/resources/webhook

const WEBHOOK_START = "https://discord.com/api/webhooks/";
const SUPPRESS_EMBEDS = 4; // no link previews under the message

/** Throws if Discord didn't accept the message. Errors never contain the link. */
export async function postToDiscord(webhookUrl: string, content: string): Promise<void> {
  if (!webhookUrl.startsWith(WEBHOOK_START)) {
    throw new Error(`The Discord webhook link must start with ${WEBHOOK_START}`);
  }

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content,
      flags: SUPPRESS_EMBEDS,
      // Never ping anyone, even if a task title contains "@everyone".
      allowed_mentions: { parse: [] },
    }),
    signal: AbortSignal.timeout(10_000), // give up after 10 seconds
  });
  if (!response.ok) throw new Error(`Discord refused the message (status ${response.status})`);
}
