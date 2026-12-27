import { afterEach, describe, expect, it, vi } from "vitest";
import { postToDiscord } from "./post-to-discord";

const LINK = "https://discord.com/api/webhooks/123/secret-token";

// Replaces the real fetch, so the tests never contact Discord.
function fakeDiscord(status: number) {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(null, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("postToDiscord", () => {
  it("sends the text without pings or link previews", async () => {
    const fetchMock = fakeDiscord(204);
    await postToDiscord(LINK, "Hello @everyone");
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(LINK);
    expect(options?.method).toBe("POST");
    expect(JSON.parse(options?.body as string)).toEqual({
      content: "Hello @everyone",
      flags: 4,
      allowed_mentions: { parse: [] },
    });
  });

  it("fails without showing the secret link when Discord refuses", async () => {
    fakeDiscord(404);
    const error = await postToDiscord(LINK, "Hi").catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toContain("404");
    expect(String(error)).not.toContain("secret-token");
  });

  it.each(["", "https://example.com/hook", "http://discord.com/api/webhooks/1/x"])(
    "sends nothing to a link that isn't a Discord webhook: %s",
    async (link) => {
      const fetchMock = fakeDiscord(204);
      await expect(postToDiscord(link, "Hi")).rejects.toThrow("must start with");
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
});
