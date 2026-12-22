import { describe, expect, it } from "vitest";
import { checkStuck, stuckLimitFromLabels } from "./stuck";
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

describe("checkStuck: team-chosen stuck limit", () => {
  it("15. a 1-day limit flags In progress after 24h", () => {
    const t = task({ status: "in_progress", lastActivityAt: ago(24) });
    expect(checkStuck(t, NOW, 1)).toBe("no_activity");
  });

  it("16. a 1-day limit does not flag at 23h", () => {
    const t = task({ status: "in_progress", lastActivityAt: ago(23) });
    expect(checkStuck(t, NOW, 1)).toBeNull();
  });

  it("17. a 7-day limit does not flag at 5 days, which the default would", () => {
    const t = task({ status: "in_progress", lastActivityAt: ago(5 * 24) });
    expect(checkStuck(t, NOW, 7)).toBeNull();
    expect(checkStuck(t, NOW)).toBe("no_activity");
  });

  it("18. the limit also applies to To do tasks", () => {
    const t = task({ createdAt: ago(2 * 24), isAssigned: true, assignedAt: ago(2 * 24) });
    expect(checkStuck(t, NOW, 2)).toBe("not_started");
    expect(checkStuck(t, NOW, 3)).toBeNull();
  });

  it("19. a half-day limit works", () => {
    const t = task({ createdAt: ago(12) });
    expect(checkStuck(t, NOW, 0.5)).toBe("unassigned");
  });

  it("20. zero, negative or NaN falls back to the 3-day default", () => {
    const fresh = task({ status: "in_progress", lastActivityAt: ago(48) });
    const old = task({ status: "in_progress", lastActivityAt: ago(72) });
    for (const bad of [0, -2, NaN, Infinity]) {
      expect(checkStuck(fresh, NOW, bad)).toBeNull();
      expect(checkStuck(old, NOW, bad)).toBe("no_activity");
    }
  });

  it("21. dropped is still immediate, whatever the limit", () => {
    const t = task({ createdAt: ago(10 * 24), droppedAt: ago(1) });
    expect(checkStuck(t, NOW, 30)).toBe("dropped");
  });
});

describe("checkStuck: per-task limit from a stuck-after:N label", () => {
  it("22. a stuck-after:7 label beats the default", () => {
    const t = task({ status: "in_progress", lastActivityAt: ago(5 * 24), labels: ["stuck-after:7"] });
    expect(checkStuck(t, NOW)).toBeNull();
  });

  it("23. a stuck-after:1 label beats a longer team limit", () => {
    const t = task({ status: "in_progress", lastActivityAt: ago(30), labels: ["stuck-after:1"] });
    expect(checkStuck(t, NOW, 5)).toBe("no_activity");
  });

  it("24. without the label, the team limit applies, then 3 days", () => {
    const t = task({ status: "in_progress", lastActivityAt: ago(4 * 24), labels: ["owner:ui"] });
    expect(checkStuck(t, NOW, 5)).toBeNull();
    expect(checkStuck(t, NOW)).toBe("no_activity");
  });

  it("25. a broken label is ignored and the team limit is used", () => {
    const t = task({ status: "in_progress", lastActivityAt: ago(4 * 24), labels: ["stuck-after:abc"] });
    expect(checkStuck(t, NOW, 5)).toBeNull();
  });

  it("26. the label also works for To do tasks", () => {
    const t = task({ createdAt: ago(5 * 24), labels: ["Stuck-After:10"] });
    expect(checkStuck(t, NOW)).toBeNull();
  });

  it("27. non-code still wins over a stuck-after label", () => {
    const t = task({ droppedAt: ago(1), labels: ["non-code", "stuck-after:1"] });
    expect(checkStuck(t, NOW)).toBeNull();
  });
});

describe("stuckLimitFromLabels", () => {
  it("28. reads the number, with any capitals and spaces", () => {
    expect(stuckLimitFromLabels(["stuck-after:7"])).toBe(7);
    expect(stuckLimitFromLabels(["STUCK-AFTER: 2"])).toBe(2);
    expect(stuckLimitFromLabels(["stuck-after:0.5"])).toBe(0.5);
  });

  it("29. returns null for no label or bad numbers", () => {
    expect(stuckLimitFromLabels([])).toBeNull();
    expect(stuckLimitFromLabels(["non-code", "owner:ui"])).toBeNull();
    for (const bad of ["stuck-after:", "stuck-after:0", "stuck-after:-3", "stuck-after:abc", "stuck-after:7d"]) {
      expect(stuckLimitFromLabels([bad])).toBeNull();
    }
  });

  it("30. picks the smallest when several are set", () => {
    expect(stuckLimitFromLabels(["stuck-after:7", "stuck-after:2", "stuck-after:oops"])).toBe(2);
  });
});
