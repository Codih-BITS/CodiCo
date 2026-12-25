import { closedIssues, issueNumberFromBranch, linkedIssues } from "@/lib/status/links";

/* eslint-disable @typescript-eslint/no-explicit-any -- webhook payloads are large; we read a few fields */

/**
 * Given a webhook event, which issue numbers might have changed status?
 * Pure function so it can be tested with sample payloads.
 */
export function affectedIssues(event: string, payload: any): number[] {
  const found = new Set<number>();
  const addBranch = (name: string | undefined) => {
    const n = name ? issueNumberFromBranch(name) : null;
    if (n !== null) found.add(n);
  };

  switch (event) {
    case "issues":
      // GitHub also calls PRs "issues"; those come through "pull_request" instead.
      if (payload.issue && !payload.issue.pull_request) found.add(payload.issue.number);
      break;
    case "create": // a branch was created
      if (payload.ref_type === "branch") addBranch(payload.ref);
      break;
    case "push": // also fires when a branch is deleted (payload.deleted)
      addBranch(payload.ref?.replace(/^refs\/heads\//, ""));
      break;
    case "pull_request": {
      const pr = payload.pull_request ?? {};
      // After an edit, `changes` holds the old text. Include it, so that a task
      // whose "Closes #12" was removed gets re-checked too.
      const old = payload.changes ?? {};
      const texts = [pr.title, pr.body, old.title?.from, old.body?.from];
      for (const text of texts) {
        for (const n of linkedIssues(pr.head?.ref ?? "", text ?? "")) found.add(n);
      }
      break;
    }
    case "issue_comment": {
      // A comment counts as activity on the task it's about.
      const issue = payload.issue ?? {};
      if (!issue.pull_request) found.add(issue.number);
      // A comment on a PR: the payload has no branch name, so use the PR's
      // "Closes #n" text to find its tasks.
      else for (const n of closedIssues(`${issue.title ?? ""}\n${issue.body ?? ""}`)) found.add(n);
      break;
    }
  }
  return [...found];
}
