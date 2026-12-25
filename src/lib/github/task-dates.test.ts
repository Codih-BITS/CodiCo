import { describe, expect, it } from "vitest";
import { assignmentDates, latestDate } from "./task-dates";

const at = (day: number) => `2026-12-${day}T10:00:00.000Z`;

describe("latestDate", () => {
  it("compares real times, not text, and skips missing dates", () => {
    // 09:00 in India is 03:30 UTC, so the second one is later.
    expect(latestDate([null, "2026-12-21T09:00:00+05:30", "2026-12-21T04:00:00Z", undefined])).toBe(
      "2026-12-21T04:00:00.000Z",
    );
  });
  it("is null when there are no dates", () => {
    expect(latestDate([null, undefined])).toBeNull();
  });
});

describe("assignmentDates", () => {
  const assigned = (day: number) => ({ event: "assigned", created_at: at(day) });
  const unassigned = (day: number) => ({ event: "unassigned", created_at: at(day) });

  it("is empty when nobody was ever assigned", () => {
    expect(assignmentDates([], false)).toEqual({ assigned_at: null, dropped_at: null });
  });
  it("uses the latest assignment", () => {
    expect(assignmentDates([assigned(10), assigned(12)], true)).toEqual({
      assigned_at: at(12),
      dropped_at: null,
    });
  });
  it("records when the last assignee was removed", () => {
    expect(assignmentDates([assigned(10), unassigned(12)], false)).toEqual({
      assigned_at: at(10),
      dropped_at: at(12),
    });
  });
  it("is not dropped when one of two assignees leaves", () => {
    expect(assignmentDates([assigned(10), assigned(10), unassigned(12)], true).dropped_at).toBeNull();
  });
});
