import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

function call(authorization?: string) {
  const headers = authorization === undefined ? undefined : { authorization };
  return GET(new Request("http://localhost/api/cron/weekly", { headers }));
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/cron/weekly", () => {
  it("runs for a caller with the right secret", async () => {
    vi.stubEnv("CRON_SECRET", "test-secret");
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect((await call("Bearer test-secret")).status).toBe(200);
  });

  it.each([undefined, "", "Bearer", "Bearer wrong", "test-secret", "Bearer test-secret2"])(
    "refuses a missing or wrong secret: %s",
    async (authorization) => {
      vi.stubEnv("CRON_SECRET", "test-secret");
      expect((await call(authorization)).status).toBe(401);
    },
  );

  // Without the check for a missing secret, "Bearer undefined" would get in.
  it.each([undefined, "Bearer", "Bearer undefined"])(
    "refuses everyone when CRON_SECRET is not set: %s",
    async (authorization) => {
      vi.stubEnv("CRON_SECRET", undefined);
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      expect((await call(authorization)).status).toBe(500);
      expect(log).toHaveBeenCalledWith("CRON_SECRET is not set");
    },
  );
});
