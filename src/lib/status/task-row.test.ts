import { describe, expect, it } from "vitest";
import { checkStuck } from "./stuck";
import { stuckInputFromRow, type TaskRow } from "./task-row";

const NOW = new Date("2026-12-21T12:00:00Z");

// A To do task opened an hour before NOW, as Supabase would return it.
function row(overrides: Partial<TaskRow> = {}): TaskRow {
  return {
    status: "todo",
    labels: [],
    assignee: null,
    created_at: "2026-12-21T11:00:00+00:00",
    assigned_at: null,
    dropped_at: null,
    last_activity_at: null,
    ...overrides,
  };
}

describe("stuckInputFromRow", () => {
  it("converts every column", () => {
    const input = stuckInputFromRow(
      row({
        status: "in_progress",
        labels: ["stuck-after:7"],
        assignee: "octocat",
        created_at: "2026-12-10T09:00:00+00:00",
        assigned_at: "2026-12-11T09:00:00+00:00",
        dropped_at: "2026-12-12T09:00:00+00:00",
        last_activity_at: "2026-12-13T09:00:00.123456+00:00",
      }),
    );
    expect(input).toEqual({
      status: "in_progress",
      labels: ["stuck-after:7"],
      createdAt: new Date("2026-12-10T09:00:00Z"),
      isAssigned: true,
      assignedAt: new Date("2026-12-11T09:00:00Z"),
      droppedAt: new Date("2026-12-12T09:00:00Z"),
      lastActivityAt: new Date("2026-12-13T09:00:00.123Z"),
    });
  });

  it("keeps empty dates as null instead of turning them into 1970", () => {
    const input = stuckInputFromRow(row());
    expect(input.assignedAt).toBeNull();
    expect(input.droppedAt).toBeNull();
    expect(input.lastActivityAt).toBeNull();
  });

  it("uses assignee, not assigned_at, to tell if someone is assigned now", () => {
    const input = stuckInputFromRow(row({ assignee: null, assigned_at: "2026-12-20T12:00:00+00:00" }));
    expect(input.isAssigned).toBe(false);
  });
});

describe("a tasks row through checkStuck", () => {
  it("leaves a new task alone", () => {
    expect(checkStuck(stuckInputFromRow(row()), NOW)).toBeNull();
  });

  it("flags In progress work with no activity for 3 days", () => {
    const r = row({ status: "in_progress", last_activity_at: "2026-12-18T12:00:00+00:00" });
    expect(checkStuck(stuckInputFromRow(r), NOW)).toBe("no_activity");
  });

  it("flags a task someone was unassigned from", () => {
    const r = row({
      assigned_at: "2026-12-20T12:00:00+00:00",
      dropped_at: "2026-12-21T10:00:00+00:00",
    });
    expect(checkStuck(stuckInputFromRow(r), NOW)).toBe("dropped");
  });
});
