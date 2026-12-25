import { describe, expect, it } from "vitest";
import { affectedIssues } from "./affected-issues";

describe("affectedIssues", () => {
  it("issue events point at that issue", () => {
    expect(affectedIssues("issues", { issue: { number: 4 } })).toEqual([4]);
  });
  it("ignores issue events that are really PRs", () => {
    expect(affectedIssues("issues", { issue: { number: 4, pull_request: {} } })).toEqual([]);
  });
  it("new branch 12-login -> 12", () => {
    expect(affectedIssues("create", { ref_type: "branch", ref: "12-login" })).toEqual([12]);
  });
  it("ignores new tags", () => {
    expect(affectedIssues("create", { ref_type: "tag", ref: "1-release" })).toEqual([]);
  });
  it("push (including branch deletion) uses the branch name", () => {
    expect(affectedIssues("push", { ref: "refs/heads/9-import", deleted: true })).toEqual([9]);
  });
  it("PRs use the branch and every issue they close, not plain mentions", () => {
    const pr = { head: { ref: "9-import" }, title: "Import", body: "Closes #9. Closes #8. Needs #5" };
    expect(affectedIssues("pull_request", { pull_request: pr })).toEqual([9, 8]);
  });
  it("re-checks an issue whose closing line was edited out of the PR", () => {
    const payload = {
      pull_request: { head: { ref: "fix" }, title: "Fix", body: "Closes #3" },
      changes: { body: { from: "Closes #12" } },
    };
    expect(affectedIssues("pull_request", payload)).toEqual([3, 12]);
  });
  it("other events affect nothing", () => {
    expect(affectedIssues("star", {})).toEqual([]);
  });
  it("a comment on an issue points at that issue", () => {
    expect(affectedIssues("issue_comment", { issue: { number: 7 } })).toEqual([7]);
  });
  it("a comment on a PR points at the issues the PR closes", () => {
    const issue = { number: 21, pull_request: {}, title: "Import", body: "Closes #9. Closes #8. Part of #5" };
    expect(affectedIssues("issue_comment", { issue })).toEqual([9, 8]);
  });
});
