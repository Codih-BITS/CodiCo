import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyGitHubSignature } from "./verify-signature";

const secret = "test-secret";
const sign = (body: string, key = secret) =>
  "sha256=" + createHmac("sha256", key).update(body).digest("hex");

describe("verifyGitHubSignature", () => {
  it("matches the example in GitHub's docs", () => {
    const signature = "sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17";
    expect(verifyGitHubSignature("Hello, World!", signature, "It's a Secret to Everybody")).toBe(true);
  });
  it("accepts a correct signature on a body with emoji", () => {
    const body = '{"title":"Ship it 🚀"}';
    expect(verifyGitHubSignature(body, sign(body), secret)).toBe(true);
  });
  it("rejects a changed body", () => {
    expect(verifyGitHubSignature('{"a":2}', sign('{"a":1}'), secret)).toBe(false);
  });
  it("rejects a signature made with another secret", () => {
    expect(verifyGitHubSignature("{}", sign("{}", "wrong"), secret)).toBe(false);
  });
  it.each([null, "", "sha256=", "sha1=abc"])("rejects a missing or malformed header: %s", (header) => {
    expect(verifyGitHubSignature("{}", header, secret)).toBe(false);
  });
});
