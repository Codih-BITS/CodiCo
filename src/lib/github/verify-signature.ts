import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Checks that a webhook really came from GitHub.
 *
 * GitHub signs every delivery with our webhook secret and sends the result in
 * the `X-Hub-Signature-256` header, like "sha256=ab12...". We compute the same
 * signature from the raw body and compare. If they match, the request is real.
 * https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries
 */
export function verifyGitHubSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
): boolean {
  if (!signatureHeader?.startsWith("sha256=")) return false;

  const expected =
    "sha256=" + createHmac("sha256", secret).update(rawBody).digest("hex");

  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  // timingSafeEqual takes the same time whether the first or last character
  // differs, so an attacker can't guess the signature one character at a time.
  return a.length === b.length && timingSafeEqual(a, b);
}
