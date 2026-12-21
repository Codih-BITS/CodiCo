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
  it("PRs use the branch and every #n in the title and body", () => {
    const pr = { head: { ref: "10-status" }, title: "Status rules", body: "Closes #10. Part of #8" };
    expect(affectedIssues("pull_request", { pull_request: pr })).toEqual([10, 8]);
  });
  it("other events affect nothing", () => {
    expect(affectedIssues("star", {})).toEqual([]);
  });
});
