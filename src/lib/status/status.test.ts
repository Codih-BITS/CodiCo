import { describe, expect, it } from "vitest";
import { computeStatus, type LinkedPullRequest } from "./compute-status";
import { closedIssues, issueNumberFromBranch, linkedIssues, mentionedIssues } from "./links";

const open = { state: "open" as const };
const day = (d: number) => new Date(Date.UTC(2026, 11, d));
const openPr: LinkedPullRequest = { state: "open", closesIssue: true };
const mergedPr = (d: number, closesIssue = true): LinkedPullRequest => ({
  state: "closed",
  mergedAt: day(d),
  closesIssue,
});

describe("computeStatus", () => {
  it("is To do with nothing linked", () => {
    expect(computeStatus(open, [], [])).toBe("todo");
  });

  it("is In progress once a branch exists", () => {
    expect(computeStatus(open, [{ name: "12-x", exists: true }], [])).toBe("in_progress");
  });

  it("goes back to To do if the only branch was deleted", () => {
    expect(computeStatus(open, [{ name: "12-x", exists: false }], [])).toBe("todo");
  });

  it("is In progress with an open PR", () => {
    expect(computeStatus(open, [], [openPr])).toBe("in_progress");
  });

  it("is Done when a PR that closes it is merged", () => {
    expect(computeStatus(open, [], [mergedPr(20)])).toBe("done");
  });

  it("is Done when the issue is closed by hand", () => {
    expect(computeStatus({ state: "closed" }, [], [])).toBe("done");
  });

  it("is not Done when the merged PR only mentions the issue", () => {
    expect(computeStatus(open, [], [mergedPr(20, false)])).toBe("todo");
  });

  it("is Done with two PRs when one closes it, even if the other is still open", () => {
    expect(computeStatus(open, [], [openPr, mergedPr(20)])).toBe("done");
  });

  it("ignores a PR closed without merging", () => {
    const abandoned: LinkedPullRequest = { state: "closed", mergedAt: null, closesIssue: true };
    expect(computeStatus(open, [], [abandoned])).toBe("todo");
  });

  it("stays In progress after an abandoned PR if the branch still exists", () => {
    const abandoned: LinkedPullRequest = { state: "closed", mergedAt: null, closesIssue: true };
    expect(computeStatus(open, [{ name: "12-x", exists: true }], [abandoned])).toBe("in_progress");
  });

  it("is not Done when the issue was reopened after the merge", () => {
    const reopened = { state: "open" as const, reopenedAt: day(21) };
    expect(computeStatus(reopened, [], [mergedPr(20)])).toBe("todo");
  });

  it("is Done again when a new fix is merged after the reopen", () => {
    const reopened = { state: "open" as const, reopenedAt: day(21) };
    expect(computeStatus(reopened, [], [mergedPr(20), mergedPr(22)])).toBe("done");
  });
});

describe("issueNumberFromBranch", () => {
  it.each([
    ["12-login-page", 12],
    ["8-webhook-endpoint", 8],
    ["main", null],
    ["feature-12", null],
    ["claude/12-x", null],
  ])("%s -> %s", (name, expected) => {
    expect(issueNumberFromBranch(name)).toBe(expected);
  });
});

describe("mentionedIssues", () => {
  it("finds each #n once", () => {
    expect(mentionedIssues("Part of #8, see #12 and #8 again")).toEqual([8, 12]);
  });
  it("ignores HTML entities and words like abc#1", () => {
    expect(mentionedIssues("&#39; abc#1")).toEqual([]);
  });
});

describe("linkedIssues", () => {
  it("uses the branch and the closing keywords, without duplicates", () => {
    expect(linkedIssues("9-import-issues", "Closes #9. Closes #8.")).toEqual([9, 8]);
  });
  it("does not link issues the PR only mentions", () => {
    expect(linkedIssues("9-import-issues", "Waits for the schema (#5) and login (#4)")).toEqual([9]);
  });
  it("links nothing for an unnumbered branch with no keywords", () => {
    expect(linkedIssues("fix-typo", "See #3")).toEqual([]);
  });
});

describe("closedIssues", () => {
  it("finds all GitHub closing keywords, any case", () => {
    expect(closedIssues("Closes #1. fixes #2, Resolved: #3, close #4")).toEqual([1, 2, 3, 4]);
  });
  it("ignores plain mentions", () => {
    expect(closedIssues("Part of #8. Refs #7")).toEqual([]);
  });
});
