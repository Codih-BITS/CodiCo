import { describe, expect, it } from "vitest";
import { roleFromPermission } from "./roles";

describe("roleFromPermission", () => {
  it("admins become owners", () => {
    expect(roleFromPermission("admin")).toBe("owner");
  });
  it("people who can push become members", () => {
    expect(roleFromPermission("maintain")).toBe("member");
    expect(roleFromPermission("write")).toBe("member");
  });
  it("read-only or no access can't join", () => {
    for (const p of ["triage", "read", "none", "", null, undefined]) {
      expect(roleFromPermission(p)).toBeNull();
    }
  });
});
