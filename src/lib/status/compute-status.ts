// The status rules: given what we know about one task (a GitHub issue) and the
// branches and pull requests linked to it, decide its column on the board.
// Pure function, so it is easy to test and never needs GitHub or the database.

export type TaskStatus = "todo" | "in_progress" | "done";

export type IssueInfo = {
  state: "open" | "closed";
  /** When the issue was last reopened, if ever. Merges before this don't count. */
  reopenedAt?: Date | null;
};

export type LinkedBranch = {
  name: string;
  /** false once the branch has been deleted on GitHub */
  exists: boolean;
};

export type LinkedPullRequest = {
  state: "open" | "closed";
  /** Set when the PR was merged (a merged PR is also "closed") */
  mergedAt?: Date | null;
  /** true if the PR says "Closes #<this issue>" (or Fixes/Resolves) */
  closesIssue: boolean;
};

/**
 * Rules, in order:
 * 1. Closed issue -> Done.
 * 2. A merged PR that closes this issue, merged after the last reopen -> Done.
 * 3. Any open PR, or any existing linked branch -> In progress.
 * 4. Otherwise -> To do. (A PR closed without merging doesn't count.)
 */
export function computeStatus(
  issue: IssueInfo,
  branches: LinkedBranch[],
  pullRequests: LinkedPullRequest[],
): TaskStatus {
  if (issue.state === "closed") return "done";

  const reopenedAt = issue.reopenedAt?.getTime() ?? -Infinity;
  const mergedAndClosesIt = pullRequests.some(
    (pr) => pr.closesIssue && pr.mergedAt && pr.mergedAt.getTime() > reopenedAt,
  );
  if (mergedAndClosesIt) return "done";

  const hasOpenPr = pullRequests.some((pr) => pr.state === "open");
  const hasBranch = branches.some((b) => b.exists);
  if (hasOpenPr || hasBranch) return "in_progress";

  return "todo";
}
