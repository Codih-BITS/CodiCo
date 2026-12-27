import { describe, expect, it } from "vitest";
import { buildSummary, DISCORD_LIMIT, type SummaryTask } from "./build-summary";

function task(overrides: Partial<SummaryTask> = {}): SummaryTask {
  return { number: 1, title: "Login page", assignee: "asha", status: "todo", stuck: null, ...overrides };
}

describe("buildSummary", () => {
  it("puts each task in its section, in order", () => {
    const text = buildSummary("Codih", [
      task({ number: 4, title: "Chart", assignee: null }),
      task({ number: 3, title: "Board", status: "in_progress", stuck: "no_activity" }),
      task({ number: 2, title: "Webhook", status: "in_progress", assignee: "ravi" }),
      task({ number: 1, title: "Login", status: "done" }),
    ]);
    expect(text).toBe(
      [
        "**Weekly summary for Codih**",
        "",
        "**Done (1)**",
        "- #1 Login (asha)",
        "",
        "**In progress (1)**",
        "- #2 Webhook (ravi)",
        "",
        "**Stuck (1)**",
        "- #3 Board (asha): no recent activity",
        "",
        "**Up next (1)**",
        "- #4 Chart (nobody assigned)",
      ].join("\n"),
    );
  });

  it("lists a stuck To do task only under Stuck", () => {
    const text = buildSummary("Codih", [task({ assignee: null, stuck: "unassigned" })]);
    expect(text).toContain("**Stuck (1)**\n- #1 Login page (nobody assigned): nobody has picked it up");
    expect(text).not.toContain("Up next");
  });

  it("says so when there are no tasks", () => {
    expect(buildSummary("Codih", [])).toContain("No tasks to report this week.");
  });

  it("lists 10 tasks per section and counts the rest", () => {
    const tasks = Array.from({ length: 12 }, (_, i) => task({ number: i + 1 }));
    const text = buildSummary("Codih", tasks);
    expect(text).toContain("**Up next (12)**");
    expect(text).toContain("- #10 ");
    expect(text).not.toContain("- #11 ");
    expect(text).toContain("- …and 2 more");
  });

  it("always fits in one Discord message, even in the worst case", () => {
    const long = { title: "*".repeat(300), assignee: "a".repeat(39) };
    const tasks = Array.from({ length: 400 }, (_, i) =>
      task({
        ...long,
        number: 100000 + i,
        status: (["done", "in_progress", "todo", "todo"] as const)[i % 4],
        stuck: i % 4 === 3 ? "dropped" : null,
      }),
    );
    const text = buildSummary("*".repeat(300), tasks);
    expect(text.length).toBeLessThanOrEqual(DISCORD_LIMIT);
    for (const heading of ["Done", "In progress", "Stuck", "Up next"]) {
      expect(text).toContain(`**${heading} (100)**`);
    }
  });

  it("keeps formatting characters in titles as plain text", () => {
    expect(buildSummary("Codih", [task({ title: "Fix __init__ *now*" })])).toContain(
      "Fix \\_\\_init\\_\\_ \\*now\\*",
    );
  });

  it("shortens a long title without cutting an emoji in half", () => {
    const text = buildSummary("Codih", [task({ title: "🚀".repeat(100) })]);
    expect(text).toContain(`- #1 ${"🚀".repeat(79)}… (asha)`);
  });
});
