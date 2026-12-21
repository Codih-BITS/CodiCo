import { describe, expect, it } from "vitest";
import { checkStuck } from "./stuck";
import type { TaskStatus } from "./compute-status";

// "now" is fixed so the tests give the same answer on every day and every machine.
const NOW = new Date("2026-12-21T12:00:00Z");
const HOUR = 60 * 60 * 1000;
const ago = (hours: number) => new Date(NOW.getTime() - hours * HOUR);
const inFuture = (seconds: number) => new Date(NOW.getTime() + seconds * 1000);

// Builds a task with sensible defaults; each test overrides only what it cares about.
function task(overrides: Partial<Parameters<typeof checkStuck>[0]> = {}) {
  return {
    status: "todo" as TaskStatus,
    labels: [] as string[],
    createdAt: ago(1), // created an hour ago: nothing is stuck by default
    isAssigned: false,
    ...overrides,
  };
}

describe("checkStuck: In progress (Rule A)", () => {
  it("1. is stuck at exactly 72h without activity", () => {
    const t = task({ status: "in_progress", lastActivityAt: ago(72) });
    expect(checkStuck(t, NOW)).toBe("no_activity");
  });

  it("2. is not stuck at 71h59m", () => {
    const t = task({ status: "in_progress", lastActivityAt: ago(72 - 1 / 60) });
    expect(checkStuck(t, NOW)).toBeNull();
  });

  it("3. is stuck when there is no known activity at all", () => {
    const t = task({ status: "in_progress", lastActivityAt: null });
    expect(checkStuck(t, NOW)).toBe("no_activity");
  });

  it("4. is not stuck when activity is a few seconds in the future (clock mismatch)", () => {
    const t = task({ status: "in_progress", lastActivityAt: inFuture(3) });
    expect(checkStuck(t, NOW)).toBeNull();
  });

  it("14. is still stuck when labels is an empty list", () => {
    const t = task({ status: "in_progress", lastActivityAt: ago(100), labels: [] });
    expect(checkStuck(t, NOW)).toBe("no_activity");
  });
});

describe("checkStuck: To do (Rule B)", () => {
  it("5. is unassigned after 72h from creation, with nobody assigned", () => {
    const t = task({ createdAt: ago(72) });
    expect(checkStuck(t, NOW)).toBe("unassigned");
  });

  it("6. restarts the clock when someone is assigned", () => {
    const t = task({ createdAt: ago(5 * 24), isAssigned: true, assignedAt: ago(24) });
    expect(checkStuck(t, NOW)).toBeNull();
  });

  it("7. is not_started when assigned 5 days ago with no branch", () => {
    const t = task({ createdAt: ago(6 * 24), isAssigned: true, assignedAt: ago(5 * 24) });
    expect(checkStuck(t, NOW)).toBe("not_started");
  });

  it("7b. is unassigned, not not_started, if the assignee was removed but an old assignedAt remains", () => {
    const t = task({ createdAt: ago(6 * 24), isAssigned: false, assignedAt: ago(5 * 24) });
    expect(checkStuck(t, NOW)).toBe("unassigned");
  });

  it("8. is dropped straight away, with no 72h wait", () => {
    const t = task({ createdAt: ago(10 * 24), droppedAt: ago(24) });
    expect(checkStuck(t, NOW)).toBe("dropped");
  });

  it("9. is not stuck when re-assigned after being dropped", () => {
    // dropped 15 Dec, assigned again 16 Dec, today is 17 Dec
    const now = new Date("2026-12-17T12:00:00Z");
    const t = task({
      createdAt: new Date("2026-12-01T12:00:00Z"),
      isAssigned: true,
      droppedAt: new Date("2026-12-15T12:00:00Z"),
      assignedAt: new Date("2026-12-16T12:00:00Z"),
    });
    expect(checkStuck(t, now)).toBeNull();
  });

  it("10. is not_started once 72h pass after the re-assignment", () => {
    // same task as 9, but today is 20 Dec (more than 72h after 16 Dec)
    const now = new Date("2026-12-20T12:00:00Z");
    const t = task({
      createdAt: new Date("2026-12-01T12:00:00Z"),
      isAssigned: true,
      droppedAt: new Date("2026-12-15T12:00:00Z"),
      assignedAt: new Date("2026-12-16T12:00:00Z"),
    });
    expect(checkStuck(t, now)).toBe("not_started");
  });
});

describe("checkStuck: never stuck", () => {
  it("11. a Done task, however old", () => {
    const t = task({ status: "done", createdAt: ago(20 * 24), lastActivityAt: ago(10 * 24) });
    expect(checkStuck(t, NOW)).toBeNull();
  });

  it("12. a non-code task, whatever the capitals", () => {
    const t = task({ droppedAt: ago(24), labels: ["Non-Code"] });
    expect(checkStuck(t, NOW)).toBeNull();
  });

  it("13. a task with other labels is not exempt", () => {
    const t = task({ droppedAt: ago(24), labels: ["owner:ui"] });
    expect(checkStuck(t, NOW)).toBe("dropped");
  });
});
