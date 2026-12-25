// Pure function, kept apart from join.ts so tests don't load server-only code.

/**
 * Turns a GitHub permission ("admin", "maintain", "write", "triage", "read",
 * "none") into a team role, or null if it isn't enough to join.
 * Pure function, so it has unit tests.
 */
export function roleFromPermission(permission: string | null | undefined): "owner" | "member" | null {
  if (permission === "admin") return "owner";
  if (permission === "maintain" || permission === "write") return "member";
  return null;
}
